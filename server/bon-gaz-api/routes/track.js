import supabase, { cors, getAuth, bad } from './helpers.js';

// Suivi privé : réservé au client propriétaire de la commande (ou à l'administrateur).
export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    if (!['client', 'admin'].includes(ctx.profile.role)) return bad(res, 'Accès réservé au client de la commande.', 403);
    const { ref } = req.query;
    if (!ref) return bad(res, 'Référence de commande requise.');
    const { data: order } = await supabase
      .from('orders')
      .select('id, ref, client_id, status, created_at, updated_at, total, subtotal, delivery_fee, delivery_type, city, commune, payment_status, depot_id')
      .eq('ref', String(ref).trim().toUpperCase())
      .maybeSingle();
    if (!order) return bad(res, 'Aucune commande ne correspond à cette référence.', 404);
    if (ctx.profile.role === 'client' && order.client_id !== ctx.user.id) return bad(res, 'Cette commande ne vous appartient pas.', 403);

    const { data: itemsRaw } = await supabase
      .from('order_items')
      .select('quantity, unit_price, product_id')
      .eq('order_id', order.id);
    const itemProductIds = [...new Set((itemsRaw || []).map((i) => i.product_id))];
    const { data: itemProducts } = itemProductIds.length
      ? await supabase.from('products').select('id, brand, capacity_kg, color').in('id', itemProductIds)
      : { data: [] };
    const itemProdMap = Object.fromEntries((itemProducts || []).map((p) => [p.id, p]));
    const items = (itemsRaw || []).map((i) => ({ ...i, products: itemProdMap[i.product_id] || null }));
    const { data: depot } = await supabase
      .from('depots')
      .select('name, city, commune, phone, lat, lng, opening_hours')
      .eq('id', order.depot_id)
      .maybeSingle();
    const { data: delivery } = await supabase
      .from('deliveries')
      .select('id, ref, status, origin_name, origin_lat, origin_lng, dest_name, dest_lat, dest_lng, current_lat, current_lng, eta_minutes, events, updated_at')
      .eq('order_id', order.id)
      .maybeSingle();

    let lastGps = null;
    if (delivery) {
      const { data: pts, error: gpsErr } = await supabase
        .from('gps_points')
        .select('lat, lng, recorded_at, speed')
        .eq('delivery_id', delivery.id)
        .order('recorded_at', { ascending: false })
        .limit(1);
      if (!gpsErr && pts?.length) {
        lastGps = pts[0];
      } else if (delivery.current_lat != null && delivery.current_lng != null) {
        // Repli : dernière position enregistrée sur la livraison
        lastGps = { lat: delivery.current_lat, lng: delivery.current_lng, recorded_at: delivery.updated_at, speed: null };
      }
    }

    return res.status(200).json({
      order: {
        ref: order.ref, status: order.status, created_at: order.created_at, updated_at: order.updated_at,
        total: order.total, subtotal: order.subtotal, delivery_fee: order.delivery_fee,
        delivery_type: order.delivery_type, city: order.city, commune: order.commune, payment_status: order.payment_status,
      },
      items: (items || []).map((i) => ({ name: `${i.products?.brand || ''} ${i.products?.capacity_kg || ''} kg ${i.products?.color || ''}`.trim(), quantity: i.quantity, unit_price: i.unit_price })),
      depot: depot || null,
      delivery: delivery || null,
      last_gps: lastGps,
    });
  } catch (err) {
    console.error('track:', err);
    return bad(res, err.message, 500);
  }
}
