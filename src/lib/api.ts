import supabase from './supabase';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface ApiOpts {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** true par défaut : attache le jeton de session si présent */
  auth?: boolean;
}

let pendingOrderAttempt: { fingerprint: string; key: string } | null = null;

async function requestFingerprint(value: unknown): Promise<string> {
  const source = JSON.stringify(value);
  try {
    if (globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fallback below */ }
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < source.length; i++) {
    const c = source.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}-${source.length}`;
}

function newIdempotencyKey(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function api<T = unknown>(path: string, opts: ApiOpts = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let requestBody = opts.body;
  let orderAttemptKey: string | null = null;
  let orderAttemptFingerprint: string | null = null;
  let orderAttemptStorageKey: string | null = null;

  // Une même tentative de commande conserve sa clé lors d'une coupure réseau
  // ou d'un rechargement. Une modification du panier crée une nouvelle clé.
  if (path === '/orders' && (opts.method || 'GET') === 'POST' && opts.body != null) {
    orderAttemptFingerprint = await requestFingerprint(opts.body);
    const storageKey = `bon-gaz:pending-order:v1:${orderAttemptFingerprint}`;
    orderAttemptStorageKey = storageKey;
    let saved: { fingerprint?: string; key?: string } | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      saved = raw ? JSON.parse(raw) : null;
    } catch { /* stockage local indisponible */ }
    if (!saved && pendingOrderAttempt) saved = pendingOrderAttempt;
    if (!saved || saved.fingerprint !== orderAttemptFingerprint || !saved.key) {
      saved = { fingerprint: orderAttemptFingerprint, key: newIdempotencyKey() };
      try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* fallback mémoire */ }
    }
    if (saved.fingerprint === orderAttemptFingerprint && saved.key) {
      orderAttemptKey = saved.key;
      pendingOrderAttempt = { fingerprint: orderAttemptFingerprint, key: saved.key };
      requestBody = { ...(opts.body as Record<string, unknown>), idempotency_key: saved.key };
    }
  }
  if (opts.auth !== false) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method: opts.method || 'GET',
      headers,
      body: requestBody !== undefined ? JSON.stringify(requestBody) : undefined,
    });
  } catch {
    throw new ApiError('Connexion au serveur impossible. Vérifiez votre réseau.', 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* réponse non JSON */ }
  if (res.ok && data !== null && orderAttemptKey) {
    if (orderAttemptStorageKey) {
      try { localStorage.removeItem(orderAttemptStorageKey); } catch { /* stockage local indisponible */ }
    }
    if (pendingOrderAttempt?.key === orderAttemptKey) pendingOrderAttempt = null;
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error || `Erreur ${res.status}`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}
