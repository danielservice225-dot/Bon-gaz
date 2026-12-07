import supabase, { cors, getAuth, getMySupplier, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const { id, me } = req.query;
      if (me === '1') {
        const ctx = await getAuth(req);
        if (!ctx) return bad(res, 'Authentification requise.', 401);
        const mine = await getMySupplier(ctx);
        return res.status(200).json({ supplier: mine });
      }
      if (id) {
        const { data, error } = await supabase.from('suppliers').select('id, name, city, address, phone, is_verified, is_demo, created_at').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'Fournisseur introuvable.', 404);
        return res.status(200).json(data);
      }
      const { data, error } = await supabase.from('suppliers').select('id, name, city, address, phone, is_verified, is_demo, created_at').order('name').limit(100);
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const mine = await getMySupplier(ctx);
      if (!mine) return bad(res, 'Aucune entreprise associée à votre compte.', 403);
      const b = req.body || {};
      const upd = {};
      for (const k of ['name', 'city', 'address', 'phone', 'contact_email']) {
        if (b[k] !== undefined) upd[k] = b[k] ? String(b[k]).slice(0, 200) : null;
      }
      if (b.lat !== undefined && b.lng !== undefined) {
        const lat = Number(b.lat), lng = Number(b.lng);
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return bad(res, 'Coordonnées GPS invalides.');
        upd.lat = lat; upd.lng = lng;
      }
      const { data, error } = await supabase.from('suppliers').update(upd).eq('id', mine.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('suppliers:', err);
    return bad(res, err.message, 500);
  }
}
