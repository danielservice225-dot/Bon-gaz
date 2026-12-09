import supabase, { cors, getAuth, getMyDepot, bad } from './helpers.js';

// Positions GPS réelles transmises uniquement par les chauffeurs autorisés.
export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'POST') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'chauffeur') return bad(res, 'Réservé aux chauffeurs autorisés.', 403);
      const { delivery_id, lat, lng, speed, accuracy } = req.body || {};
      if (!delivery_id || lat == null || lng == null) return bad(res, 'Livraison et coordonnées requises.');
      const latitude = Number(lat), longitude = Number(lng), gpsAccuracy = accuracy == null ? null : Number(accuracy);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || (latitude === 0 && longitude === 0)) return bad(res, 'Coordonnées GPS invalides.');
      if (gpsAccuracy != null && (!Number.isFinite(gpsAccuracy) || gpsAccuracy <= 0 || gpsAccuracy > 10000)) return bad(res, 'Précision GPS invalide.');
      const { data: delivery } = await supabase.from('deliveries').select('id, driver_id, status').eq('id', Number(delivery_id)).maybeSingle();
      if (!delivery) return bad(res, 'Livraison introuvable.', 404);
      if (delivery.driver_id !== ctx.user.id) return bad(res, 'Vous n\'êtes pas affecté à cette livraison.', 403);
      if (['reception_confirmee'].includes(delivery.status)) return bad(res, 'Livraison terminée : partage GPS arrêté.');
      const { error } = await supabase.from('gps_points').insert({
        delivery_id: Number(delivery_id),
        driver_id: ctx.user.id,
        lat: latitude,
        lng: longitude,
        speed: speed != null ? Number(speed) : null,
        accuracy: gpsAccuracy,
      });
      if (error) throw error;
      await supabase
        .from('deliveries')
        .update({ current_lat: latitude, current_lng: longitude, updated_at: new Date().toISOString() })
        .eq('id', Number(delivery_id));
      return res.status(201).json({ ok: true });
    }

    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const { delivery_id } = req.query;
      if (!delivery_id) return bad(res, 'Livraison requise.');
      const { data: delivery } = await supabase.from('deliveries').select('*').eq('id', Number(delivery_id)).maybeSingle();
      if (!delivery) return bad(res, 'Livraison introuvable.', 404);

      // Autorisation : chauffeur affecté, client de la commande, dépôt, fournisseur ou admin
      let allowed = ctx.profile.role === 'admin' || delivery.driver_id === ctx.user.id;
      if (!allowed && delivery.order_id) {
        const { data: ord } = await supabase.from('orders').select('client_id, depot_id').eq('id', delivery.order_id).maybeSingle();
        if (ord && ord.client_id === ctx.user.id) allowed = true;
        if (!allowed && ctx.profile.role === 'depot' && ord) {
          const mine = await getMyDepot(ctx);
          allowed = Boolean(mine && mine.id === ord.depot_id);
        }
      }
      if (!allowed && delivery.supply_id && ctx.profile.role === 'fournisseur') {
        const { data: sup } = await supabase.from('supplies').select('supplier_id').eq('id', delivery.supply_id).maybeSingle();
        if (sup) {
          const { data: mine } = await supabase.from('suppliers').select('id').or(`owner_id.eq.${ctx.user.id},owner_email.eq.${ctx.user.email}`).maybeSingle();
          allowed = mine && mine.id === sup.supplier_id;
        }
      }
      if (!allowed) return bad(res, 'Accès refusé.', 403);

      const { data, error } = await supabase
        .from('gps_points')
        .select('*')
        .eq('delivery_id', Number(delivery_id))
        .order('recorded_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      return res.status(200).json(data);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('gps:', err);
    return bad(res, err.message, 500);
  }
}
