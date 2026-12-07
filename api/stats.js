import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    const scope = req.query.scope;
    const days = lastDays(14);

    if (scope === 'depot') {
      const mine = await getMyDepot(ctx);
      if (!mine) return bad(res, 'Aucun dépôt associé à votre compte.', 403);
      const { data: orders } = await supabase.from('orders').select('*').eq('depot_id', mine.id).order('created_at', { ascending: false }).limit(500);
      const ids = (orders || []).map((o) => o.id);
      const { data: items } = ids.length ? await supabase.from('order_items').select('*, products(brand, capacity_kg, color)').in('order_id', ids) : { data: [] };
      const valid = (orders || []).filter((o) => o.status !== 'annulee');

      const revenueByDay = days.map((d) => ({
        label: d.slice(5),
        value: valid.filter((o) => (o.created_at || '').slice(0, 10) === d).reduce((s, o) => s + (o.total || 0), 0),
      }));
      const statusCount = {};
      (orders || []).forEach((o) => { statusCount[o.status] = (statusCount[o.status] || 0) + 1; });
      const prodQty = {};
      (items || []).forEach((i) => {
        const k = i.products ? `${i.products.brand} ${i.products.capacity_kg} kg` : 'Produit';
        prodQty[k] = (prodQty[k] || 0) + i.quantity;
      });
      const topProducts = Object.entries(prodQty).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }));
      const { data: offers } = await supabase.from('depot_products').select('stock, products(brand, capacity_kg)').eq('depot_id', mine.id);
      const alerts = (offers || []).filter((o) => o.stock <= 5).map((o) => ({ label: o.products ? `${o.products.brand} ${o.products.capacity_kg} kg` : 'Produit', stock: o.stock }));
      const { data: supplies } = await supabase.from('supplies').select('status').eq('depot_id', mine.id).limit(200);

      return res.status(200).json({
        ca_total: valid.reduce((s, o) => s + (o.total || 0), 0),
        ca_day: valid.filter((o) => (o.created_at || '').slice(0, 10) === days[13]).reduce((s, o) => s + (o.total || 0), 0),
        orders_count: (orders || []).length,
        pending: (orders || []).filter((o) => o.status === 'en_attente').length,
        revenue_by_day: revenueByDay,
        orders_by_status: statusCount,
        top_products: topProducts,
        stock_alerts: alerts,
        supplies_by_status: countBy(supplies || [], 'status'),
      });
    }

    if (scope === 'fournisseur') {
      const mine = await getMySupplier(ctx);
      if (!mine) return bad(res, 'Aucune entreprise associée à votre compte.', 403);
      const { data: supplies } = await supabase.from('supplies').select('*, products(brand, capacity_kg), depots(name, city)').eq('supplier_id', mine.id).order('created_at', { ascending: false }).limit(300);
      const sup = supplies || [];
      const delivered = sup.filter((s) => ['livree', 'recue'].includes(s.status));
      const qtyByDay = days.map((d) => ({
        label: d.slice(5),
        value: delivered.filter((s) => (s.updated_at || '').slice(0, 10) === d).reduce((sum, s) => sum + s.quantity, 0),
      }));
      const depotQty = {};
      delivered.forEach((s) => { const k = s.depots?.name || 'Dépôt'; depotQty[k] = (depotQty[k] || 0) + s.quantity; });
      const topDepots = Object.entries(depotQty).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }));
      const { data: trucks } = await supabase.from('trucks').select('status').eq('supplier_id', mine.id);
      const { data: deliveries } = await supabase.from('deliveries').select('id, status').eq('type', 'approvisionnement').limit(500);

      return res.status(200).json({
        supplies_count: sup.length,
        supplies_by_status: countBy(sup, 'status'),
        bottles_delivered: delivered.reduce((s, x) => s + x.quantity, 0),
        qty_by_day: qtyByDay,
        top_depots: topDepots,
        trucks_by_status: countBy(trucks || [], 'status'),
        deliveries_done: (deliveries || []).filter((d) => d.status === 'reception_confirmee').length,
      });
    }

    return bad(res, 'Portée inconnue (scope).');
  } catch (err) {
    console.error('stats:', err);
    return bad(res, err.message, 500);
  }
}

function countBy(rows, key) {
  const out = {};
  rows.forEach((r) => { out[r[key]] = (out[r[key]] || 0) + 1; });
  return out;
}

function lastDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
