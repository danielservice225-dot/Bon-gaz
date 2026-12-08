import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, makeRef, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const role = ctx.profile.role;

      if (role === 'depot') {
        const mine = await getMyDepot(ctx);
        if (!mine) return res.status(200).json([]);
        const { data, error } = await supabase
          .from('supplies').select('*').eq('depot_id', mine.id)
          .order('created_at', { ascending: false }).limit(100);
        if (error) throw error;
        return res.status(200).json(await attachDeliveries(await enrichSupplies(data || [], ['products', 'suppliers'])));
      }
      if (role === 'fournisseur') {
        const mine = await getMySupplier(ctx);
        if (!mine) return res.status(200).json([]);
        const { data, error } = await supabase
          .from('supplies').select('*').eq('supplier_id', mine.id)
          .order('created_at', { ascending: false }).limit(100);
        if (error) throw error;
        return res.status(200).json(await attachDeliveries(await enrichSupplies(data || [], ['products', 'depots'])));
      }
      if (role === 'admin') {
        const { data, error } = await supabase
          .from('supplies').select('*').order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(await attachDeliveries(await enrichSupplies(data || [], ['products', 'depots', 'suppliers'])));
      }
      return res.status(200).json([]);
    }

    if (req.method === 'POST') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'depot') return bad(res, 'Réservé aux dépôts.', 403);
      const mine = await getMyDepot(ctx);
      if (!mine) return bad(res, 'Aucun dépôt associé à votre compte.', 403);
      const { supplier_id, product_id, quantity, unit_price, notes } = req.body || {};
      if (!supplier_id || !product_id || !Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
        return bad(res, 'Fournisseur, produit et quantité sont requis.');
      }
      const { data: supplier } = await supabase.from('suppliers').select('*').eq('id', supplier_id).maybeSingle();
      if (!supplier) return bad(res, 'Fournisseur introuvable.', 404);
      const { data: product } = await supabase.from('products').select('*').eq('id', product_id).maybeSingle();
      if (!product) return bad(res, 'Produit introuvable.', 404);

      const { data, error } = await supabase
        .from('supplies')
        .insert({
          ref: makeRef('APP'),
          depot_id: mine.id,
          supplier_id: Number(supplier_id),
          product_id: Number(product_id),
          quantity: Number(quantity),
          unit_price: unit_price != null && Number(unit_price) > 0 ? Math.round(Number(unit_price)) : null,
          notes: notes ? String(notes).slice(0, 300) : null,
          status: 'envoyee',
        })
        .select()
        .single();
      if (error) throw error;
      await notifyUser({
        email: supplier.owner_email,
        title: 'Nouvelle demande d\'approvisionnement',
        body: `${mine.name} demande ${quantity}× ${product.brand} ${product.capacity_kg} kg (${data.ref}).`,
        link: '/fournisseur/commandes', type: 'supply',
      });
      return res.status(201).json(data);
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const b = req.body || {};
      if (!b.id || !b.action) return bad(res, 'Approvisionnement et action requis.');
      const { data: supply } = await supabase.from('supplies').select('*').eq('id', b.id).maybeSingle();
      if (!supply) return bad(res, 'Approvisionnement introuvable.', 404);
      const role = ctx.profile.role;

      // ----- Dépôt : confirmer la réception (incrémente le stock) -----
      if (b.action === 'reception') {
        if (role !== 'depot') return bad(res, 'Action réservée au dépôt.', 403);
        const mine = await getMyDepot(ctx);
        if (!mine || mine.id !== supply.depot_id) return bad(res, 'Cette demande ne concerne pas votre dépôt.', 403);
        if (supply.status !== 'livree') return bad(res, 'La livraison doit d\'abord être confirmée par le chauffeur.');
        const { data: updated, error } = await supabase
          .from('supplies')
          .update({ status: 'recue', updated_at: new Date().toISOString() })
          .eq('id', supply.id)
          .select()
          .single();
        if (error) throw error;
        const { data: offer } = await supabase
          .from('depot_products').select('id, stock').eq('depot_id', supply.depot_id).eq('product_id', supply.product_id).maybeSingle();
        if (offer) {
          await supabase.from('depot_products')
            .update({ stock: offer.stock + supply.quantity, updated_at: new Date().toISOString() })
            .eq('id', offer.id);
        } else {
          await supabase.from('depot_products').insert({
            depot_id: supply.depot_id,
            product_id: supply.product_id,
            price: supply.unit_price || 0,
            stock: supply.quantity,
            delivery_available: true,
          });
        }
        const { data: sup2 } = await supabase.from('suppliers').select('owner_email').eq('id', supply.supplier_id).maybeSingle();
        await notifyUser({
          email: sup2?.owner_email,
          title: 'Approvisionnement réceptionné',
          body: `${mine.name || 'Le dépôt'} a confirmé la réception de ${supply.ref} (${supply.quantity} bouteilles).`,
          link: '/fournisseur/historique', type: 'supply',
        });
        return res.status(200).json(updated);
      }

      // ----- Fournisseur : accepter / refuser / planifier -----
      if (role !== 'fournisseur' && role !== 'admin') return bad(res, 'Action non autorisée.', 403);
      const mine = await getMySupplier(ctx);
      if (role === 'fournisseur') {
        if (!mine) return bad(res, 'Aucune entreprise associée.', 403);
        if (mine.id !== supply.supplier_id) return bad(res, 'Cette demande ne concerne pas votre entreprise.', 403);
      }

      if (b.action === 'accept') {
        if (supply.status !== 'envoyee') return bad(res, 'Cette demande a déjà été traitée.');
        const { data, error } = await supabase
          .from('supplies').update({ status: 'acceptee', updated_at: new Date().toISOString() }).eq('id', supply.id).select().single();
        if (error) throw error;
        const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', supply.depot_id).maybeSingle();
        await notifyUser({ email: dep?.owner_email, title: 'Demande acceptée', body: `Votre demande ${supply.ref} a été acceptée par le fournisseur. En attente de planification.`, link: '/depot/approvisionnements', type: 'supply' });
        return res.status(200).json(data);
      }

      if (b.action === 'refuse') {
        if (!['envoyee', 'acceptee'].includes(supply.status)) return bad(res, 'Cette demande a déjà été traitée.');
        const { data, error } = await supabase
          .from('supplies').update({ status: 'refusee', updated_at: new Date().toISOString() }).eq('id', supply.id).select().single();
        if (error) throw error;
        const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', supply.depot_id).maybeSingle();
        await notifyUser({ email: dep?.owner_email, title: 'Demande refusée', body: `Votre demande ${supply.ref} a été refusée par le fournisseur.`, link: '/depot/approvisionnements', type: 'supply' });
        return res.status(200).json(data);
      }

      if (b.action === 'plan') {
        if (!['envoyee', 'acceptee'].includes(supply.status)) return bad(res, 'Cette demande a déjà été planifiée ou traitée.');
        const { truck_id, driver_id, scheduled_date } = b;
        if (!truck_id || !driver_id || !scheduled_date) return bad(res, 'Camion, chauffeur et date de chargement requis.');
        const { data: truck } = await supabase.from('trucks').select('*').eq('id', truck_id).maybeSingle();
        if (!truck || truck.supplier_id !== supply.supplier_id) return bad(res, 'Camion invalide.');
        const { data: depot } = await supabase.from('depots').select('*').eq('id', supply.depot_id).maybeSingle();
        const { data: supplierRow } = await supabase.from('suppliers').select('*').eq('id', supply.supplier_id).maybeSingle();

        const ins = await supabase
          .from('deliveries')
          .insert({
            ref: makeRef('LVR'),
            type: 'approvisionnement',
            supply_id: supply.id,
            truck_id: Number(truck_id),
            driver_id,
            origin_name: supplierRow?.name || 'Fournisseur',
            origin_lat: supplierRow?.lat ?? null,
            origin_lng: supplierRow?.lng ?? null,
            dest_name: depot?.name || 'Dépôt',
            dest_lat: depot?.lat ?? null,
            dest_lng: depot?.lng ?? null,
            status: 'planifiee',
            cargo: `${supply.quantity}× bouteilles`,
            events: [{ status: 'planifiee', at: new Date().toISOString(), note: 'Transport planifié' }],
          })
          .select()
          .single();
        if (ins.error) throw ins.error;

        const { data, error } = await supabase
          .from('supplies')
          .update({ status: 'planifiee', truck_id: Number(truck_id), driver_id, scheduled_date, updated_at: new Date().toISOString() })
          .eq('id', supply.id)
          .select()
          .single();
        if (error) throw error;
        const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', supply.depot_id).maybeSingle();
        await notifyUser({ email: dep?.owner_email, title: 'Livraison planifiée', body: `Votre demande ${supply.ref} est planifiée pour le ${scheduled_date.slice(0, 10)}.`, link: '/depot/approvisionnements', type: 'supply' });
        await notifyUser({ userId: driver_id, title: 'Nouvelle mission de transport', body: `${supplierRow?.name || 'Fournisseur'} → ${depot?.name || 'dépôt'} · ${supply.quantity} bouteilles.`, link: `/chauffeur/mission/${ins.data.id}`, type: 'mission' });
        return res.status(200).json(data);
      }

      return bad(res, 'Action inconnue.');
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('supplies:', err);
    return bad(res, err.message, 500);
  }
}

async function enrichSupplies(rows, withTables) {
  if (!rows?.length) return rows;
  const ids = [...new Set(rows.flatMap((s) => [
    withTables.includes('products') ? s.product_id : null,
    withTables.includes('depots') ? s.depot_id : null,
    withTables.includes('suppliers') ? s.supplier_id : null,
  ]).filter(Boolean))];
  const [prods, deps, sups] = ids.length
    ? await Promise.all([
        supabase.from('products').select('id, brand, capacity_kg, color').in('id', ids),
        supabase.from('depots').select('id, name, city, commune, phone, lat, lng, owner_email').in('id', ids),
        supabase.from('suppliers').select('id, name, city, phone, lat, lng').in('id', ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const pMap = Object.fromEntries((prods.data || []).map((p) => [p.id, p]));
  const dMap = Object.fromEntries((deps.data || []).map((d) => [d.id, d]));
  const sMap = Object.fromEntries((sups.data || []).map((s) => [s.id, s]));
  return rows.map((s) => ({
    ...s,
    product: pMap[s.product_id] || null,
    depot: dMap[s.depot_id] || null,
    supplier: sMap[s.supplier_id] || null,
  }));
}

async function attachDeliveries(supplies) {
  const ids = supplies.map((s) => s.id);
  if (!ids.length) return supplies;
  const { data: dels } = await supabase.from('deliveries').select('*').in('supply_id', ids);
  const map = Object.fromEntries((dels || []).map((d) => [d.supply_id, d]));
  return supplies.map((s) => ({ ...s, delivery: map[s.id] || null }));
}
