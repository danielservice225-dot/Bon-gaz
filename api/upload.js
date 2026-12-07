import supabase, { cors, getAuth, bad } from './helpers.js';

const BUCKET = 'bongaz-media';
const MAX_BASE64 = 5_500_000; // ~4 Mo de fichier

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method !== 'POST') return bad(res, 'Méthode non autorisée.', 405);
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);

    const { fileName, fileBase64, contentType } = req.body || {};
    if (!fileName || !fileBase64) return bad(res, 'Fichier requis.');
    if (fileBase64.length > MAX_BASE64) return bad(res, 'Fichier trop volumineux (4 Mo maximum).', 413);
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (contentType && !allowed.includes(contentType)) return bad(res, 'Format non autorisé (JPEG, PNG ou WebP).');

    const safe = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
    const path = `uploads/${Date.now()}-${safe}`;
    const buffer = Buffer.from(fileBase64, 'base64');

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, buffer, { contentType: contentType || 'image/jpeg', upsert: true });
    if (error) throw error;

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return res.status(200).json({ url: urlData.publicUrl, path });
  } catch (err) {
    console.error('upload:', err);
    return bad(res, err.message, 500);
  }
}
