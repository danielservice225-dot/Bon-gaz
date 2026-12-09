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

      // Chargement des offres + produits + dépôts
      const offerIds = items.map((i) => Number(i.depot_product_id));
      const { data: offers, error: e1 } = await supabase.from('depot_products').select('*').in('id', offerIds);
      if (e1) throw e1;
      const offerMap = Object.fromEntries((offers || []).map((o) => [o.id, o]));
      const productIds = [...new Set((offers || []).map((o) => o.product_id))];
      const depotIds = [...new Set((offers || []).map((o) => o.depot_id))];
      const { data: products } = await supabase.from('products').select('*').in('id', productIds);
      const { data: depots } = await supabase.from('depots').select('id, name, city, commune, quartier, address, phone, lat, lng, opening_hours, photo_url, description, rating, rating_count, is_verified, is_demo, created_at').in('id', depotIds);
      const prodMap = Object.fromEntries((products || []).map((p) => [p.id, p]));
      const depotMap = Object.fromEntries((depots || []).map((d) => [d.id, d]));

      // Vérification des stocks et groupement par dépôt
      for (const it of items) {
        const offer = offerMap[it.depot_product_id];
        if (!offer) return bad(res, 'Un article du panier n\'est plus disponible.');
        if (Number(it.quantity) > offer.stock) {
          const prod = prodMap[offer.product_id];
          return bad(res, `Stock insuffisant pour ${prod ? prod.brand + ' ' + prod.capacity_kg + ' kg' : 'un produit'} (${offer.stock} disponible(s)).`);
        }
      }

      const groups = {};
      for (const it of items) {
        const offer = offerMap[it.depot_product_id];
        (groups[offer.depot_id] ||= []).push(it);
      }

      const created = [];
      const errs = [];
      for (const [depotId, group] of Object.entries(groups)) {
        const depot = depotMap[depotId];
        const enriched = group.map((it) => {
          const offer = offerMap[it.depot_product_id];
          const prod = prodMap[offer.product_id];
          return { ...it, offer, prod, line_total: offer.price * Number(it.quantity) };
        });
        const subtotal = enriched.reduce((s, e) => s + e.line_total, 0);
        // Les frais de livraison sont confirmés par le dépôt avant préparation ; aucun forfait fictif n'est ajouté ici.
        const deliveryFee = 0;
        const total = subtotal + deliveryFee;
        const ref = makeRef('CMD');

        const { data: order, error } = await supabase
          .from('orders')
          .insert({
            ref,
            client_id: ctx.user.id,
            depot_id: Number(depotId),
            status: 'en_attente',
            delivery_type: deliveryType,
            delivery_address: b.delivery_address || null,
            city: b.city || depot?.city || '—',
            commune: b.commune || null,
            quartier: b.quartier || null,
            dest_lat: b.dest_lat != null ? Number(b.dest_lat) : null,
            dest_lng: b.dest_lng != null ? Number(b.dest_lng) : null,
            dest_accuracy_m: b.dest_accuracy_m != null ? Number(b.dest_accuracy_m) : null,
            dest_location_source: b.dest_location_source || null,
            dest_location_captured_at: b.dest_location_captured_at || null,
            delivery_fee: deliveryFee,
            subtotal,
            total,
            payment_method: paymentMethod,
            payment_status: 'en_attente',
            note: b.note ? String(b.note).slice(0, 300) : null,
          })
          .select()
          .single();
        if (error) { errs.push(error.message); continue; }

        await supabase.from('order_items').insert(
          enriched.map((e) => ({
            order_id: order.id,
            product_id: e.offer.product_id,
            depot_product_id: e.offer.id,
            quantity: Number(e.quantity),
            unit_price: e.offer.price,
          }))
        );

        // Décrément du stock (réservation)
        for (const e of enriched) {
          await supabase
            .from('depot_products')
            .update({ stock: Math.max(0, e.offer.stock - Number(e.quantity)), updated_at: new Date().toISOString() })
            .eq('id', e.offer.id);
        }

        // Aucun paiement ni commission fictifs : les transactions sont créées par une intégration de paiement réelle.

        // Notifications
        await notifyUser({
          email: depot?.owner_email,
          title: 'Nouvelle commande reçue',
          body: `Commande ${ref} · ${formatShort(enriched)} · total ${total} FCFA`,
          link: '/depot/commandes', type: 'order',
        });
        await notifyUser({
          userId: ctx.user.id,
          title: 'Commande enregistrée',
          body: `Votre commande ${ref} chez ${depot?.name || 'dépôt'} est en attente de confirmation.`,
          link: `/suivi/${ref}`, type: 'order',
        });

        created.push({ ...order, depot_name: depot?.name || null });
      }

      if (!created.length) return bad(res, 'Création impossible : ' + (errs[0] || 'erreur inconnue'), 500);
      return res.status(201).json({ orders: created, notice: "Commande(s) enregistrée(s). Le règlement s'effectue directement auprès du dépôt." });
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
        en_preparation: ['prete', 'annulee'],
        prete: ['en_livraison', 'annulee'],
      };

      if (role === 'depot' || role === 'admin') {
        const allowed = depotTransitions[order.status] || [];
        if (!allowed.includes(status)) return bad(res, `Transition impossible : ${order.status} → ${status}.`);
      }

      // Annulation : restitution du stock
      if (status === 'annulee' && order.status !== 'annulee') {
        const { data: items } = await supabase.from('order_items').select('*').eq('order_id', order.id);
        for (const it of items || []) {
          const { data: offer } = await supabase.from('depot_products').select('stock').eq('id', it.depot_product_id).maybeSingle();
          if (offer) {
            await supabase.from('depot_products')
              .update({ stock: offer.stock + it.quantity, updated_at: new Date().toISOString() })
              .eq('id', it.depot_product_id);
          }
        }
        await supabase.from('transactions').update({ status: 'annule' }).eq('order_id', order.id).eq('status', 'en_attente');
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
        if (!ins.error) delivery = ins.data;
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
  // Jointure manuelle produits (les embeds PostgREST exigent des clés étrangères)
  const productIds = [...new Set((itemsRes.data || []).map((i) => i.product_id))];
  const { data: prods } = productIds.length
    ? await supabase.from('products').select('*').in('id', productIds)
    : { data: [] };
  const prodMap = Object.fromEntries((prods || []).map((p) => [p.id, p]));
  const depotMap = Object.fromEntries((depotsRes.data || []).map((d) => [d.id, d]));
  const clientMap = Object.fromEntries((clientsRes.data || []).map((c) => [c.id, c]));
  const deliveryMap = Object.fromEntries((deliveriesRes.data || []).map((d) => [d.order_id, d]));
  return orders.map((o) => ({
    ...o,
    items: (itemsRes.data || []).filter((i) => i.order_id === o.id).map((i) => ({ ...i, products: prodMap[i.product_id] || null })),
    depot: depotMap[o.depot_id] || null,
    client: clientMap[o.client_id] || null,
    delivery: deliveryMap[o.id] || null,
  }));
}
