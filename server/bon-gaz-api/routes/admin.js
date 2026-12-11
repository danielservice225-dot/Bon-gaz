import supabase, { cors, getAuth, bad, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'admin') return bad(res, 'Réservé aux administrateurs.', 403);
      const view = req.query.view || 'stats';

      if (view === 'stats') {
        const [users, depots, suppliers, orders, deliveries, complaints, tx, subs] = await Promise.all([
          supabase.from('profiles').select('*', { count: 'exact', head: true }),
          supabase.from('depots').select('*', { count: 'exact', head: true }),
          supabase.from('suppliers').select('*', { count: 'exact', head: true }),
          supabase.from('orders').select('id, status, total, city, created_at, depot_id').limit(1000),
          supabase.from('deliveries').select('*', { count: 'exact', head: true }),
          supabase.from('complaints').select('status').limit(500),
          supabase.from('transactions').select('type, amount, status').limit(1000),
          supabase.from('subscriptions').select('plan, status, amount').limit(500),
        ]);

        const days = lastDays(14);
        const ordersByDay = days.map((d) => ({
          label: d, value: (orders.data || []).filter((o) => (o.created_at || '').slice(0, 10) === d && o.status !== 'annulee').reduce((s, o) => s + (o.total || 0), 0),
        }));
        const statusCount = {};
        (orders.data || []).forEach((o) => { statusCount[o.status] = (statusCount[o.status] || 0) + 1; });
        const cityCount = {};
        (orders.data || []).forEach((o) => { cityCount[o.city] = (cityCount[o.city] || 0) + 1; });
        const topCities = Object.entries(cityCount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }));
        const caTotal = (orders.data || []).filter((o) => o.status !== 'annulee').reduce((s, o) => s + (o.total || 0), 0);
        const commissions = (tx.data || []).filter((t) => t.type === 'commission').reduce((s, t) => s + (t.amount || 0), 0);
        const mrr = (subs.data || []).filter((s) => s.status === 'actif').reduce((s, x) => s + (x.amount || 0), 0);

        return res.status(200).json({
          counts: {
            users: users.count || 0,
            depots: depots.count || 0,
            suppliers: suppliers.count || 0,
            orders: (orders.data || []).length,
            deliveries: deliveries.count || 0,
            complaints_open: (complaints.data || []).filter((c) => c.status !== 'resolue').length,
          },
          ca_total: caTotal,
          commissions,
          mrr,
          orders_by_day: ordersByDay,
          orders_by_status: statusCount,
          top_cities: topCities,
        });
      }

      if (view === 'activity') {
        const { data, error } = await supabase.from('activity_audit_log').select('id,actor_id,actor_role,action,entity_table,entity_id,changed_fields,created_at').order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        const ids = [...new Set((data || []).map((row) => row.actor_id).filter(Boolean))];
        const profiles = ids.length ? await supabase.from('profiles').select('id,full_name,email').in('id', ids) : { data: [] };
        if (profiles.error) throw profiles.error;
        const map = Object.fromEntries((profiles.data || []).map((p) => [p.id, p]));
        return res.status(200).json((data || []).map((row) => ({ ...row, actor: map[row.actor_id] || null })));
      }
      if (view === 'users') {
        const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (view === 'depots') {
        const { data, error } = await supabase.from('depots').select('*').order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        const counts = await supabase.from('depot_products').select('depot_id, stock').limit(2000);
        const map = {};
        (counts.data || []).forEach((o) => { map[o.depot_id] = (map[o.depot_id] || 0) + 1; });
        return res.status(200).json((data || []).map((d) => ({ ...d, offers_count: map[d.id] || 0 })));
      }
      if (view === 'suppliers') {
        const { data, error } = await supabase.from('suppliers').select('*').order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (view === 'orders') {
        const { data, error } = await supabase.from('orders').select('*, depots(name, city), profiles(full_name, email)').order('created_at', { ascending: false }).limit(300);
        if (error) {
          // Repli sans embed si le schéma n'est pas en cache
          const { data: fallback } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(300);
          return res.status(200).json(fallback || []);
        }
        return res.status(200).json(data || []);
      }
      if (view === 'transactions') {
        const { data, error } = await supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (view === 'subscriptions') {
        const [subs, plans] = await Promise.all([
          supabase.from('subscriptions').select('*').order('started_at', { ascending: false }).limit(200),
          supabase.from('plans').select('*').order('price'),
        ]);
        return res.status(200).json({ subs: subs.data || [], plans: plans.data || [] });
      }
      if (view === 'complaints') {
        const { data, error } = await supabase.from('complaints').select('*').order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (view === 'logistics') {
        const { data: dels, error } = await supabase
          .from('deliveries').select('*')
          .in('status', ['planifiee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement'])
          .order('updated_at', { ascending: false }).limit(100);
        if (error) throw error;
        const list = dels || [];
        const truckIds = list.map((d) => d.truck_id).filter(Boolean);
        const driverIds = [...new Set(list.map((d) => d.driver_id).filter(Boolean))];
        const deliveryIds = list.map((d) => d.id);
        const [trucks, drivers, gps] = await Promise.all([
          truckIds.length ? supabase.from('trucks').select('*').in('id', truckIds) : Promise.resolve({ data: [] }),
          driverIds.length ? supabase.from('profiles').select('id, full_name, phone').in('id', driverIds) : Promise.resolve({ data: [] }),
          deliveryIds.length ? supabase.from('gps_points').select('delivery_id, accuracy, recorded_at').in('delivery_id', deliveryIds).order('recorded_at', { ascending: false }).limit(1000) : Promise.resolve({ data: [] }),
        ]);
        const tMap = Object.fromEntries((trucks.data || []).map((t) => [t.id, t]));
        const dMap = Object.fromEntries((drivers.data || []).map((d) => [d.id, d]));
        const gpsMap = {};
        for (const point of gps.data || []) if (!gpsMap[point.delivery_id]) gpsMap[point.delivery_id] = point;
        return res.status(200).json(list.map((d) => ({
          ...d,
          truck: d.truck_id ? tMap[d.truck_id] || null : null,
          driver: d.driver_id ? dMap[d.driver_id] || null : null,
          gps_last_at: gpsMap[d.id]?.recorded_at || null,
          gps_accuracy_m: gpsMap[d.id]?.accuracy ?? null,
        })));
      }

      return bad(res, 'Vue inconnue.');
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'admin') return bad(res, 'Réservé aux administrateurs.', 403);
      const { action, id, value } = req.body || {};
      if (!action || !id) return bad(res, 'Action et identifiant requis.');

      if (action === 'verify_depot') {
        const { error } = await supabase.from('depots').update({ is_verified: !!value }).eq('id', id);
        if (error) throw error;
        const { data: dep } = await supabase.from('depots').select('owner_email, name').eq('id', id).maybeSingle();
        await notifyUser({ email: dep?.owner_email, title: value ? 'Dépôt vérifié' : 'Vérification retirée', body: value ? `Votre dépôt ${dep?.name} est désormais vérifié par BON GAZ.` : `La vérification de ${dep?.name} a été retirée.`, link: '/depot/infos', type: 'admin' });
        return res.status(200).json({ ok: true });
      }
      if (action === 'verify_supplier') {
        const { error } = await supabase.from('suppliers').update({ is_verified: !!value }).eq('id', id);
        if (error) throw error;
        const { data: sup } = await supabase.from('suppliers').select('owner_email, name').eq('id', id).maybeSingle();
        await notifyUser({ email: sup?.owner_email, title: value ? 'Fournisseur vérifié' : 'Vérification retirée', body: value ? `Votre entreprise ${sup?.name} est vérifiée par BON GAZ.` : 'Vérification retirée.', link: '/fournisseur/infos', type: 'admin' });
        return res.status(200).json({ ok: true });
      }
      if (action === 'toggle_user') {
        const { data: prof } = await supabase.from('profiles').select('is_active').eq('id', id).maybeSingle();
        if (!prof) return bad(res, 'Utilisateur introuvable.', 404);
        const { error } = await supabase.from('profiles').update({ is_active: !prof.is_active }).eq('id', id);
        if (error) throw error;
        return res.status(200).json({ ok: true, is_active: !prof.is_active });
      }

      return bad(res, 'Action inconnue.');
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('admin:', err);
    return bad(res, err.message, 500);
  }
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
