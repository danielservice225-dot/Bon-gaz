import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const config = { api: { bodyParser: false } };

const MAX_BODY_BYTES = 64 * 1024;
const CLOCK_TOLERANCE_SECONDS = 300;

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Payload trop volumineux.'), { statusCode: 413 });
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function validSignature(rawBody, signature, timestamp, secret) {
  if (!/^\d{10}$/.test(timestamp || '') || !/^[a-f0-9]{64}$/.test(signature || '')) return false;
  const epoch = Number(timestamp);
  if (!Number.isSafeInteger(epoch) || Math.abs(Math.floor(Date.now() / 1000) - epoch) > CLOCK_TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(rawBody).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // Health checks / browser preflight. These methods never process payment events.
  if (req.method === 'GET') {
    return res.status(200).json({ status: 'ok', service: 'BON GAZ SasPay webhook' });
  }
  if (req.method === 'HEAD') {
    return res.status(200).end();
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS, POST');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS, POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Webhook-Signature, X-Webhook-Timestamp, X-Webhook-Event');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS, POST');
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  let rawBody;
  try {
    rawBody = await readRawBody(req);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message || 'Corps invalide.' });
  }

  let payload = null;
  if (rawBody.length > 0) {
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      // A bodyless POST can be an availability probe; malformed payment events fail below.
    }
  }

  const eventType = payload?.event;
  const data = payload?.data;
  const headerEvent = req.headers['x-webhook-event'];
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  const signature = req.headers['x-webhook-signature'];
  const timestamp = req.headers['x-webhook-timestamp'];

  // Availability probes and explicit test events cannot create or confirm payments.
  // Allow those harmless checks even before the merchant has configured its secret.
  if (!secret && (rawBody.length === 0 || eventType === 'webhook.test')) {
    return res.status(200).json({ status: 'ok', service: 'BON GAZ SasPay webhook', test: true });
  }

  if (!secret) {
    console.error('SasPay webhook: SASPAY_WEBHOOK_SECRET absent; payment event refused.');
    return res.status(503).json({ error: 'Configurez le secret de signature SasPay dans Vercel.' });
  }

  // A signed test event is acknowledged without database writes or order updates.
  if (eventType === 'webhook.test') {
    if ((signature || timestamp) && !validSignature(rawBody, signature, timestamp, secret)) {
      return res.status(401).json({ error: 'Signature ou horodatage invalide.' });
    }
    if (headerEvent && headerEvent !== eventType) {
      return res.status(400).json({ error: 'Type d’événement incohérent.' });
    }
    if (data != null && (typeof data !== 'object' || Array.isArray(data))) {
      return res.status(400).json({ error: 'Format de webhook de test invalide.' });
    }
    return res.status(200).json({ received: true, test: true });
  }

  // Actual payment-related events always require a valid HMAC and fresh timestamp.
  if (!validSignature(rawBody, signature, timestamp, secret)) {
    return res.status(401).json({ error: 'Signature ou horodatage invalide.' });
  }

  if (typeof eventType !== 'string' || !eventType || eventType.length > 100 ||
      !data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ error: 'Format de webhook invalide.' });
  }
  if (headerEvent && headerEvent !== eventType) {
    return res.status(400).json({ error: 'Type d’événement incohérent.' });
  }

  const bodyHash = createHash('sha256').update(rawBody).digest('hex');
  const eventId = typeof data.id === 'string' || typeof data.id === 'number' ? String(data.id) : '';
  const providerEventId = eventId
    ? eventType + ':' + eventId.slice(0, 180)
    : eventType + ':sha256:' + bodyHash;

  const row = {
    provider_event_id: providerEventId,
    event_type: eventType,
    transaction_reference: typeof data.reference === 'string' ? data.reference.slice(0, 180) : null,
    transaction_status: typeof data.status === 'string' ? data.status.slice(0, 40) : null,
    amount: data.amount != null && /^\d+(\.\d{1,2})?$/.test(String(data.amount)) ? Number(data.amount) : null,
    charged: data.charged != null && /^\d+(\.\d{1,2})?$/.test(String(data.charged)) ? Number(data.charged) : null,
    net_amount: data.net_amount != null && /^\d+(\.\d{1,2})?$/.test(String(data.net_amount)) ? Number(data.net_amount) : null,
    currency: typeof data.currency === 'string' ? data.currency.slice(0, 3) : null,
    payload_sha256: bodyHash,
    processing_status: 'pending_review',
  };

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('SasPay webhook: configuration Supabase serveur absente.');
    return res.status(503).json({ error: 'Stockage temporairement indisponible.' });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.from('saspay_webhook_events').insert(row);
  if (error?.code === '23505') {
    return res.status(200).json({ received: true, duplicate: true });
  }
  if (error) {
    console.error('SasPay webhook persistence failed:', error.message);
    return res.status(500).json({ error: 'Échec de l’enregistrement de l’événement.' });
  }

  // This receiver verifies and records events only. Payment settlement and wallet
  // crediting remain a separate workflow.
  return res.status(200).json({ received: true, processed: false });
}
