import supabase, { cors, getAuth, getMyDepot, bad, makeRef, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'POST') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (!['client', 'admin'].includes(ctx.profile.role)) return bad(res, 'Seuls les clients peuvent commander.', 403);
      const b = req.body || {};
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return bad(res, 'Panier vide.');
      if (items.some((i) => !i.depot_product_id || !Number.isInteger(Number(i.quantity)) || Number(i.quantity) < 1)) {
        return bad(res, 'Articles invalides.');
      }
      const deliveryType = b.delivery_type === 'retrait' ? 'retrait' : 'domicile';
      if (deliveryType === 'domicile' && (!b.delivery_address || !b.city)) {
        return bad(res, 'Adresse de livraison requise (ville et adresse).');
      }
      const hasDestLat = b.dest_lat != null, hasDestLng = b.dest_lng != null;
      if (hasDestLat !== hasDestLng) return bad(res, 'Les deux coordonnées GPS sont nécessaires.');
      if (hasDestLat) {
        const lat = Number(b.dest_lat), lng = Number(b.dest_lng), accuracy = Number(b.dest_accuracy_m);
        const capturedAt = Date.parse(b.dest_location_captured_at || '');
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) return bad(res, 'Coordonnées GPS de livraison invalides.');
        if (b.dest_location_source !== 'device_geolocation' || !Number.isFinite(accuracy) || accuracy <= 0 || accuracy > 10000 || !Number.isFinite(capturedAt) || capturedAt > Date.now() + 60000 || Date.now() - capturedAt > 10 * 60 * 1000) return bad(res, 'Capture GPS de livraison invalide ou trop ancienne. Reprenez votre position.');
      }
      // Seul le règlement direct auprès du dépôt est activé tant qu'aucun prestataire de paiement n'est raccordé.
      const paymentMethod = 'livraison';
      const idempotencyKey = String(b.idempotency_key || '');
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) return bad(res, 'Clé de commande invalide. Rechargez le formulaire et réessayez.', 400);

      // Préparer les groupes par dépôt. La réservation et la création des commandes
      // sont exécutées dans une seule transaction PostgreSQL (verrouillage FOR UPDATE).
      const offerIds = [...new Set(items.map((i) => Number(i.depot_product_id)))];
      const { data: offers, error: offersError } = await supabase.from('depot_products').select('*').in('id', offerIds);
      if (offersError) throw offersError;
      const offerMap = Object.fromEntries((offers || []).map((o) => [String(o.id), o]));
      if (Object.keys(offerMap).length !== offerIds.length) return bad(res, "Un article du panier n'est plus disponible.");
      const productIds = [...new Set((offers || []).map((o) => o.product_id))];
      const depotIds = [...new Set((offers || []).map((o) => o.depot_id))];
      const [{ data: products, error: productsError }, { data: depots, error: depotsError }] = await Promise.all([
        supabase.from('products').select('*').in('id', productIds),
        supabase.from('depots').select('id, name, city, owner_email').in('id', depotIds),
      ]);
      if (productsError) throw productsError;
      if (depotsError) throw depotsError;
      const prodMap = Object.fromEntries((products || []).map((p) => [p.id, p]));
      const depotMap = Object.fromEntries((depots || []).map((d) => [d.id, d]));
      const groups = new Map();
      for (const item of items) {
        const offer = offerMap[String(Number(item.depot_product_id))];
        if (!offer) return bad(res, "Un article du panier n'est plus disponible.");
        if (!groups.has(offer.depot_id)) groups.set(offer.depot_id, []);
        groups.get(offer.depot_id).push({
          depot_product_id: offer.id,
          quantity: Number(item.quantity),
        });
      }

      const payload = [...groups.entries()].map(([depotId, group]) => ({
        ref: `CMD-${idempotencyKey.replace(/-/g, '').toUpperCase()}-${depotId}`,
        client_id: ctx.user.id,
        depot_id: depotId,
        delivery_type: deliveryType,
        delivery_address: b.delivery_address || null,
        city: b.city || depotMap[depotId]?.city || '—',
        commune: b.commune || null,
        quartier: b.quartier || null,
        dest_lat: b.dest_lat != null ? Number(b.dest_lat) : null,
        dest_lng: b.dest_lng != null ? Number(b.dest_lng) : null,
        dest_accuracy_m: b.dest_accuracy_m != null ? Number(b.dest_accuracy_m) : null,
        dest_location_source: b.dest_location_source || null,
        dest_location_captured_at: b.dest_location_captured_at || null,
        note: b.note ? String(b.note).slice(0, 300) : null,
        items: group,
      }));

      const { data: createdRows, error: createError } = await supabase.rpc('bon_gaz_create_orders_atomic', { p_client_id: ctx.user.id, p_idempotency_key: idempotencyKey, p_orders: payload });
      if (createError) {
        const message = /Stock insuffisant|Offre introuvable/i.test(createError.message)
          ? createError.message
          : "Impossible d'enregistrer la commande. Aucun stock n'a été réservé.";
        return bad(res, message, 409);
      }
      const created = (createdRows || []).map((order) => ({
        ...order,
        depot_name: depotMap[order.depot_id]?.name || null,
      }));

      // Les notifications sont secondaires : une panne de notification ne doit
      // jamais faire croire que la commande transactionnelle a échoué.
      for (const order of created) {
        const depot = depotMap[order.depot_id];
        const group = groups.get(order.depot_id) || [];
        const shortItems = group.map((it) => {
          const offer = offerMap[String(it.depot_product_id)];
          const product = prodMap[offer?.product_id];
          return `${it.quantity}× ${product?.brand || ''} ${product?.capacity_kg || ''}kg`;
        }).join(', ');
        try {
          await notifyUser({
            email: depot?.owner_email,
            title: 'Nouvelle commande reçue',
            body: `Commande ${order.ref} · ${shortItems} · total ${order.total} FCFA`,
            link: '/depot/commandes', type: 'order',
          });
          await notifyUser({
            userId: ctx.user.id,
            title: 'Commande enregistrée',
            body: `Votre commande ${order.ref} chez ${depot?.name || 'dépôt'} est en attente de confirmation.`,
            link: `/suivi/${order.ref}`, type: 'order',
          });
        } catch (notificationError) {
          console.error('order notification failed:', order.ref, notificationError);
        }
      }
      return res.status(201).json({
        orders: created,
        notice: "Commande(s) enregistrée(s). Le stock a été réservé de façon atomique. Le règlement s'effectue directement auprès du dépôt.",
      });
    }

    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const role = ctx.profile.role;

      if (role === 'client') {
        const { data: orders, error } = await supabase
          .from('orders').select('*').eq('client_id', ctx.user.id).order('created_at', { ascending: false }).limit(100);
        if (error) throw error;
        return res.status(200).json(await enrichOrders(orders));
      }
      if (role === 'depot') {
        const mine = await getMyDepot(ctx);
        if (!mine) return res.status(200).json([]);
        const { data: orders, error } = await supabase
          .from('orders').select('*').eq('depot_id', mine.id).order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(await enrichOrders(orders));
      }
      if (role === 'admin') {
        const { data: orders, error } = await supabase
          .from('orders').select('*').order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        return res.status(200).json(await enrichOrders(orders));
      }
      return res.status(200).json([]);
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const { id, status } = req.body || {};
      if (!id || !status) return bad(res, 'Commande et statut requis.');
      const { data: order } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
      if (!order) return bad(res, 'Commande introuvable.', 404);

      const role = ctx.profile.role;
      let depot = null;
      if (role === 'depot') {
        depot = await getMyDepot(ctx);
        if (!depot || depot.id !== order.depot_id) return bad(res, 'Cette commande ne concerne pas votre dépôt.', 403);
      } else if (role === 'client') {
        if (order.client_id !== ctx.user.id) return bad(res, 'Cette commande ne vous appartient pas.', 403);
        if (status !== 'annulee') return bad(res, 'Les clients peuvent uniquement annuler une commande.', 403);
        if (!['en_attente', 'confirmee'].includes(order.status)) return bad(res, 'Cette commande ne peut plus être annulée (déjà en préparation ou en livraison).');
      } else if (role !== 'admin') {
        return bad(res, 'Action non autorisée.', 403);
      }

      const depotTransitions = {
        en_attente: ['confirmee', 'annulee'],
        confirmee: ['en_preparation', 'annulee'],
        en_preparation: ['prete'],
        prete: ['en_livraison'],
      };

      if (role === 'depot' || role === 'admin') {
        const allowed = depotTransitions[order.status] || [];
        if (!allowed.includes(status)) return bad(res, `Transition impossible : ${order.status} → ${status}.`);
      }

      // Annulation et restitution du stock dans une transaction verrouillée.
      if (status === 'annulee' && order.status !== 'annulee') {
        const { error: cancelError } = await supabase.rpc('bon_gaz_cancel_order_atomic', { p_order_id: order.id });
        if (cancelError) return bad(res, cancelError.message, 409);
      }

      let delivery = null;
      if (status === 'en_livraison') {
        const { data: d } = await supabase.from('depots').select('*').eq('id', order.depot_id).maybeSingle();
        const etaMin = d && order.dest_lat != null
          ? Math.round(15 + distanceKm(d.lat, d.lng, order.dest_lat, order.dest_lng) * 2.5)
          : 30;
        const ins = await supabase
          .from('deliveries')
          .insert({
            ref: makeRef('LVR'),
            type: 'commande_client',
            order_id: order.id,
            origin_name: d?.name || 'Dépôt',
            origin_lat: d?.lat ?? null,
            origin_lng: d?.lng ?? null,
            dest_name: [order.city, order.commune, order.quartier].filter(Boolean).join(', ') || 'Client',
            dest_lat: order.dest_lat,
            dest_lng: order.dest_lng,
            status: 'planifiee',
            cargo: 'Bouteilles de gaz (commande client)',
            eta_minutes: etaMin,
            events: [{ status: 'planifiee', at: new Date().toISOString(), note: 'Livraison planifiée par le dépôt' }],
          })
          .select()
          .single();
        if (ins.error) throw ins.error;
        delivery = ins.data;
      }

      const { data: updated, error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', order.id)
        .select()
        .single();
      if (error) throw error;

      const depot2 = depot || (await supabase.from('depots').select('*').eq('id', order.depot_id).maybeSingle()).data;
      const labels = {
        confirmee: 'Commande confirmée', en_preparation: 'Commande en préparation',
        prete: 'Commande prête', en_livraison: 'Commande en livraison', annulee: 'Commande annulée', livree: 'Commande livrée',
      };
      try {
        await notifyUser({
          userId: order.client_id,
          title: labels[status] || 'Commande mise à jour',
          body: `Commande ${order.ref} : ${labels[status]?.toLowerCase() || status}.`,
          link: `/suivi/${order.ref}`, type: 'order',
        });
        if (role === 'client' && depot2?.owner_email) {
          await notifyUser({
            email: depot2.owner_email,
            title: 'Commande annulée par le client',
            body: `La commande ${order.ref} a été annulée par le client. Le stock a été restitué.`,
            link: '/depot/commandes', type: 'order',
          });
        }
      } catch (notificationError) {
        console.error('order status notification failed:', order.ref, notificationError);
      }

      return res.status(200).json({ order: updated, delivery });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('orders:', err);
    return bad(res, err.message, 500);
  }
}

function formatShort(items) {
  return items.map((e) => `${e.quantity}× ${e.prod?.brand || ''} ${e.prod?.capacity_kg || ''}kg`).join(', ');
}

function distanceKm(a1, b1, a2, b2) {
  const R = 6371;
  const dLat = ((a2 - a1) * Math.PI) / 180;
  const dLng = ((b2 - b1) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a1 * Math.PI) / 180) * Math.cos((a2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

async function enrichOrders(orders) {
  if (!orders?.length) return [];
  const ids = orders.map((o) => o.id);
  const depotIds = [...new Set(orders.map((o) => o.depot_id))];
  const clientIds = [...new Set(orders.map((o) => o.client_id))];
  const [itemsRes, depotsRes, clientsRes, deliveriesRes] = await Promise.all([
    supabase.from('order_items').select('*').in('order_id', ids),
    supabase.from('depots').select('*').in('id', depotIds),
    supabase.from('profiles').select('id, full_name, phone, email').in('id', clientIds),
    supabase.from('deliveries').select('*').in('order_id', ids),
  ]);
  const driverIds = [...new Set((deliveriesRes.data || []).map((d) => d.driver_id).filter(Boolean))];
  const { data: drivers } = driverIds.length
    ? await supabase.from('profiles').select('id, full_name, phone').in('id', driverIds)
    : { data: [] };
  // Jointure manuelle produits (les embeds PostgREST exigent des clés étrangères)
  const productIds = [...new Set((itemsRes.data || []).map((i) => i.product_id))];
  const { data: prods } = productIds.length
    ? await supabase.from('products').select('*').in('id', productIds)
    : { data: [] };
  const prodMap = Object.fromEntries((prods || []).map((p) => [p.id, p]));
  const depotMap = Object.fromEntries((depotsRes.data || []).map((d) => [d.id, d]));
  const clientMap = Object.fromEntries((clientsRes.data || []).map((c) => [c.id, c]));
  const deliveryMap = Object.fromEntries((deliveriesRes.data || []).map((d) => [d.order_id, { ...d, driver: (drivers || []).find((driver) => driver.id === d.driver_id) || null }]));
  return orders.map((o) => ({
    ...o,
    items: (itemsRes.data || []).filter((i) => i.order_id === o.id).map((i) => ({ ...i, products: prodMap[i.product_id] || null })),
    depot: depotMap[o.depot_id] || null,
    client: clientMap[o.client_id] || null,
    delivery: deliveryMap[o.id] || null,
  }));
}
