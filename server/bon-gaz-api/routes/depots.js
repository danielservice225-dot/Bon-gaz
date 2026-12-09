import supabase, { cors, getAuth, getMyDepot, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const { id, meta, city, q } = req.query;

      if (id) {
        const { data: depot, error } = await supabase.from('depots').select('id, name, city, commune, quartier, address, phone, lat, lng, location_source, location_accuracy_m, location_captured_at, opening_hours, photo_url, description, rating, rating_count, is_verified, is_demo, created_at').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!depot) return bad(res, 'Dépôt introuvable.', 404);
        const offers = await supabase
          .from('depot_products').select('*').eq('depot_id', id).gt('stock', -1).limit(200);
        const products = offers.data?.length
          ? await supabase.from('products').select('*').in('id', offers.data.map((o) => o.product_id))
          : { data: [] };
        const map = Object.fromEntries((products.data || []).map((p) => [p.id, p]));
        return res.status(200).json({
          depot,
          offers: (offers.data || []).map((o) => ({ ...o, product: map[o.product_id] || null })).sort((a, b) => (a.product?.capacity_kg || 0) - (b.product?.capacity_kg || 0) || a.price - b.price),
        });
      }

      if (meta === '1') {
        const { data, error } = await supabase.from('depots').select('city, commune').limit(1000);
        if (error) throw error;
        const cities = [...new Set((data || []).map((d) => d.city))].sort();
        const communes = [...new Set((data || []).map((d) => d.commune).filter(Boolean))].sort();
        return res.status(200).json({ cities, communes });
      }

      let query = supabase.from('depots').select('id, name, city, commune, quartier, address, phone, lat, lng, opening_hours, photo_url, description, rating, rating_count, is_verified, is_demo, created_at').order('is_verified', { ascending: false }).order('name').limit(200);
      if (city) query = query.eq('city', city);
      if (q) query = query.or(`name.ilike.%${q}%,quartier.ilike.%${q}%,commune.ilike.%${q}%,city.ilike.%${q}%`);
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const mine = await getMyDepot(ctx);
      if (!mine) return bad(res, 'Aucun dépôt associé à votre compte.', 403);
      const b = req.body || {};
      const upd = {};
      for (const k of ['name', 'city', 'commune', 'quartier', 'address', 'phone', 'opening_hours', 'description']) {
        if (b[k] !== undefined) upd[k] = b[k] ? String(b[k]).slice(0, 200) : null;
      }
      if (b.photo_url !== undefined) upd.photo_url = b.photo_url || null;
      if (b.lat !== undefined && b.lng !== undefined) {
        const lat = Number(b.lat), lng = Number(b.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) return bad(res, 'Coordonnées GPS invalides.');
        const accuracy = Number(b.location_accuracy_m);
        const capturedAt = Date.parse(b.location_captured_at || '');
        if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > 10000 || !Number.isFinite(capturedAt) || capturedAt > Date.now() + 60000 || Date.now() - capturedAt > 10 * 60 * 1000) return bad(res, 'Capture GPS invalide ou trop ancienne : reprenez votre position.');
        upd.lat = lat; upd.lng = lng; upd.location_source = 'device_geolocation'; upd.location_accuracy_m = accuracy; upd.location_captured_at = new Date(capturedAt).toISOString();
      }
      const { data, error } = await supabase.from('depots').update(upd).eq('id', mine.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('depots:', err);
    return bad(res, err.message, 500);
  }
}
