import supabase, { cors, getAuth, bad } from './helpers.js';

const BUCKET = 'bon-gaz-client-photos';
const MAX_BYTES = 4 * 1024 * 1024;
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Connectez-vous pour envoyer une photo.', 401);

    if (req.method === 'POST') {
      const { fileBase64, contentType, photo_kind = 'product', description = '', related_product_id = null } = req.body || {};
      if (!MIME_EXT[contentType]) return bad(res, 'Format accepté : JPEG, PNG ou WebP.');
      if (!['product', 'bottle', 'other'].includes(photo_kind)) return bad(res, 'Type de photo invalide.');
      if (typeof fileBase64 !== 'string' || !fileBase64 || fileBase64.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) return bad(res, 'Photo manquante ou supérieure à 4 Mo.', 413);
      const buffer = Buffer.from(fileBase64, 'base64');
      if (!buffer.length || buffer.length > MAX_BYTES) return bad(res, 'Photo vide ou supérieure à 4 Mo.', 413);
      const signatureOk =
        (contentType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) ||
        (contentType === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ||
        (contentType === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP');
      if (!signatureOk) return bad(res, 'Le contenu du fichier ne correspond pas à son format déclaré.');
      const id = crypto.randomUUID();
      const storagePath = `${ctx.user.id}/${id}.${MIME_EXT[contentType]}`;
      const uploaded = await supabase.storage.from(BUCKET).upload(storagePath, buffer, { contentType, upsert: false, cacheControl: '3600' });
      if (uploaded.error) throw uploaded.error;
      const inserted = await supabase.from('client_photo_submissions').insert({
        user_id: ctx.user.id, storage_path: storagePath, photo_kind,
        description: String(description).trim().slice(0, 500) || null,
        related_product_id: related_product_id ? Number(related_product_id) : null,
      }).select('id,status,created_at').single();
      if (inserted.error) {
        await supabase.storage.from(BUCKET).remove([storagePath]);
        throw inserted.error;
      }
      return res.status(201).json({ submission: inserted.data, message: 'Photo reçue et placée en attente de vérification.' });
    }

    if (req.method === 'GET') {
      const isAdmin = ctx.profile.role === 'admin';
      const query = supabase.from('client_photo_submissions')
        .select('id,user_id,storage_path,photo_kind,description,related_product_id,status,moderation_note,moderated_by,moderated_at,created_at')
        .order('created_at', { ascending: false }).limit(250);
      if (!isAdmin) query.eq('user_id', ctx.user.id);
      const result = await query;
      if (result.error) throw result.error;
      const rows = result.data || [];
      const userIds = [...new Set(rows.map((r) => r.user_id))];
      const profiles = userIds.length ? await supabase.from('profiles').select('id,full_name,email,phone,role,city').in('id', userIds) : { data: [] };
      if (profiles.error) throw profiles.error;
      const profileMap = Object.fromEntries((profiles.data || []).map((p) => [p.id, p]));
      const items = await Promise.all(rows.map(async (row) => {
        const signed = await supabase.storage.from(BUCKET).createSignedUrl(row.storage_path, 300);
        return { ...row, user: profileMap[row.user_id] || null, signed_url: signed.data?.signedUrl || null };
      }));
      return res.status(200).json({ items });
    }

    if (req.method === 'PATCH') {
      if (ctx.profile.role !== 'admin') return bad(res, 'Réservé aux administrateurs.', 403);
      const { id, status, moderation_note = '' } = req.body || {};
      if (!id || !['approved', 'rejected', 'flagged'].includes(status)) return bad(res, 'Identifiant ou décision de modération invalide.');
      const update = await supabase.from('client_photo_submissions').update({
        status, moderation_note: String(moderation_note).trim().slice(0, 500) || null,
        moderated_by: ctx.user.id, moderated_at: new Date().toISOString(),
      }).eq('id', id).select('id,status').maybeSingle();
      if (update.error) throw update.error;
      if (!update.data) return bad(res, 'Photo introuvable.', 404);
      return res.status(200).json({ submission: update.data });
    }
    return bad(res, 'Méthode non autorisée.', 405);
  } catch (error) {
    console.error('photos:', error);
    return bad(res, error.message || 'Erreur du service photo.', 500);
  }
}