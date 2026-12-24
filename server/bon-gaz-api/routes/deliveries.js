import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, notifyUser } from './helpers.js';

async function hasValidDriverIdentity(userId) {\n  const { data } = await supabase.from('driver_verifications').select('status,document_expires_on').eq('user_id', userId).maybeSingle();\n  return !!data && data.status === 'approved' && data.document_expires_on >= new Date().toISOString().slice(0, 10);\n}\n\nconst STEP_ORDER = ['planifiee', 'acceptee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement', 'reception_confirmee'];

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const role = ctx.profile.role;

      if (req.query.available_drivers === '1') {
        if (role !== 'depot' && role !== 'admin') return bad(res, 'Accès refusé.', 403);
        const { data: drivers, error } = await supabase
          .from('profiles').select('id, full_name, phone')
          .eq('role', 'chauffeur').eq('is_active', true).order('full_name');
        if (error) throw error;
        const { data: verified } = await supabase.from('driver_verifications').select('user_id').eq('status', 'approved').gte('document_expires_on', new Date().toISOString().slice(0, 10));\n        const verifiedIds = new Set((verified || []).map((d) => d.user_id));\n        const { data: busy } = await supabase.from('deliveries').select('driver_id')
          .not('driver_id', 'is', null).neq('status', 'reception_confirmee');
        const busyIds = new Set((busy || []).map((d) => d.driver_id));
        return res.status(200).json((drivers || []).filter((d) => verifiedIds.has(d.id) && !busyIds.has(d.id)));
      }

      if (req.query.order_id) {
        const orderId = Number(req.query.order_id);
        const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle();
        if (!order) return bad(res, 'Commande introuvable.', 404);
        let allowed = role === 'admin' || order.client_id === ctx.user.id;
        if (!allowed && role === 'depot') {
          const mine = await getMyDepot(ctx);
          allowed = mine && mine.id === order.depot_id;
        }
        if (!allowed) return bad(res, 'Accès refusé.', 403);
        const { data: delivery } = await supabase.from('deliveries').select('*').eq('order_id', orderId).maybeSingle();
        const trail = delivery ? await supabase.from('gps_points').select('*').eq('delivery_id', delivery.id).order('recorded_at', { ascending: true }).limit(400) : { data: [] };
        return res.status(200).json({ delivery: delivery || null, gps: trail.data || [] });
      }

      let deliveries = [];
      if (role === 'chauffeur') {
        const { data } = await supabase
          .from('deliveries').select('*').eq('driver_id', ctx.user.id)
          .order('created_at', { ascending: false }).limit(60);
        deliveries = data || [];
      } else if (role === 'fournisseur') {
        const mine = await getMySupplier(ctx);
        if (!mine) return res.status(200).json([]);
        const { data: supplies } = await supabase.from('supplies').select('id').eq('supplier_id', mine.id);
        const { data: trucks } = await supabase.from('trucks').select('id').eq('supplier_id', mine.id);
        const sIds = (supplies || []).map((s) => s.id);
        const tIds = (trucks || []).map((t) => t.id);
        let res1 = { data: [] }, res2 = { data: [] };
        if (sIds.length) res1 = await supabase.from('deliveries').select('*').in('supply_id', sIds).order('created_at', { ascending: false }).limit(100);
        if (tIds.length) res2 = await supabase.from('deliveries').select('*').in('truck_id', tIds).order('created_at', { ascending: false }).limit(100);
        const seen = new Set();
        deliveries = [...(res1.data || []), ...(res2.data || [])].filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
      } else if (role === 'depot') {
        const mine = await getMyDepot(ctx);
        if (!mine) return res.status(200).json([]);
        const { data: orders } = await supabase.from('orders').select('id').eq('depot_id', mine.id).limit(500);
        const oIds = (orders || []).map((o) => o.id);
        if (oIds.length) {
          const { data } = await supabase.from('deliveries').select('*').in('order_id', oIds).order('created_at', { ascending: false }).limit(100);
          deliveries = data || [];
        }
      } else if (role === 'admin') {
        const { data } = await supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(300);
        deliveries = data || [];
      }

      return res.status(200).json(await enrichDeliveries(deliveries));
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const b = req.body || {};
      if (!b.id) return bad(res, 'Livraison requise.');
      const { data: delivery } = await supabase.from('deliveries').select('*').eq('id', b.id).maybeSingle();
      if (!delivery) return bad(res, 'Livraison introuvable.', 404);
      const role = ctx.profile.role;

      // ----- Affectation camion / chauffeur ----- (fournisseur, dépôt ou admin)
      if (b.action === 'assign') {
        if (!['fournisseur', 'depot', 'admin'].includes(role)) return bad(res, 'Action non autorisée.', 403);
        let allowedSupplierId = null;
        if (role === 'fournisseur') {
          const mine = await getMySupplier(ctx);
          if (!mine) return bad(res, 'Aucune entreprise associée.', 403);
          if (delivery.type !== 'approvisionnement' || !delivery.supply_id) return bad(res, 'Un fournisseur ne peut affecter que ses livraisons d’approvisionnement.', 403);
          const { data: supply } = await supabase.from('supplies').select('supplier_id').eq('id', delivery.supply_id).maybeSingle();
          if (!supply || supply.supplier_id !== mine.id) return bad(res, 'Cette livraison ne concerne pas votre entreprise.', 403);
          allowedSupplierId = mine.id;
        }
        if (role === 'depot') {
          const mine = await getMyDepot(ctx);
          if (!mine || delivery.type !== 'commande_client' || !delivery.order_id) return bad(res, 'Cette livraison ne concerne pas votre dépôt.', 403);
          const { data: order } = await supabase.from('orders').select('depot_id').eq('id', delivery.order_id).maybeSingle();
          if (!order || order.depot_id !== mine.id) return bad(res, 'Cette livraison ne concerne pas votre dépôt.', 403);
        }
        let truck = null;
        if (b.truck_id) {
          const { data } = await supabase.from('trucks').select('id, supplier_id').eq('id', Number(b.truck_id)).maybeSingle();
          truck = data;
          if (!truck) return bad(res, 'Camion introuvable.', 404);
          if (allowedSupplierId && truck.supplier_id !== allowedSupplierId) return bad(res, 'Ce camion n’appartient pas à votre entreprise.', 403);
        }
        let driver = null;
        if (b.driver_id) {
          const { data } = await supabase.from('profiles').select('id, role, supplier_id, is_active').eq('id', b.driver_id).maybeSingle();
          driver = data;
          if (!driver || driver.role !== 'chauffeur' || !driver.is_active) return bad(res, 'Chauffeur invalide ou inactif.', 400);\n          if (!await hasValidDriverIdentity(driver.id)) return bad(res, 'Ce livreur ne possède pas de pièce d’identité validée et en cours de validité.', 403);
          const [{ data: activeJobs }, { data: activeRefills }] = await Promise.all([
            supabase.from('deliveries').select('id').eq('driver_id', driver.id).neq('status', 'reception_confirmee').limit(1),
            supabase.from('refill_requests').select('id').eq('assigned_driver_id', driver.id).in('status', ['driver_assigned','picked_up']).limit(1),
          ]);
          if ((activeJobs || []).length || (activeRefills || []).length) return bad(res, 'Ce livreur a déjà une mission en cours.', 409);
          if (allowedSupplierId && driver.supplier_id !== allowedSupplierId) return bad(res, 'Ce chauffeur n’appartient pas à votre entreprise.', 403);
          if (truck && driver.supplier_id !== truck.supplier_id) return bad(res, 'Le chauffeur et le camion doivent appartenir à la même entreprise.', 400);
        }
        const upd = {};
        if (b.truck_id !== undefined) upd.truck_id = b.truck_id ? Number(b.truck_id) : null;
        if (b.driver_id !== undefined) upd.driver_id = b.driver_id || null;
        const { data, error } = await supabase.from('deliveries').update({ ...upd, updated_at: new Date().toISOString() }).eq('id', delivery.id).select().single();
        if (error) throw error;
        if (b.driver_id) {
          await notifyUser({
            userId: b.driver_id,
            title: 'Nouvelle mission de livraison',
            body: `${delivery.origin_name} → ${delivery.dest_name} · ${delivery.cargo || ''}${delivery.dest_lat != null && delivery.dest_lng != null ? ' · Position GPS disponible' : ' · Adresse : ' + delivery.dest_name}`,
            link: `/chauffeur/mission/${delivery.id}`, type: 'mission',
          });
        }
        return res.status(200).json(data);
      }

      // ----- Preuve de livraison (chauffeur) -----
      if (b.action === 'proof') {
        if (delivery.driver_id !== ctx.user.id && role !== 'admin') return bad(res, 'Vous n\'êtes pas affecté à cette livraison.', 403);
        const { data, error } = await supabase
          .from('deliveries')
          .update({
            recipient_name: b.recipient_name ? String(b.recipient_name).slice(0, 120) : null,
            proof_url: b.proof_url || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', delivery.id)
          .select()
          .single();
        if (error) throw error;
        return res.status(200).json(data);
      }

      // ----- Changement d'étape (chauffeur affecté) -----
      const newStatus = b.status;
      if (!newStatus) return bad(res, 'Statut requis.');
      if (delivery.driver_id !== ctx.user.id && role !== 'admin') return bad(res, 'Vous n\'êtes pas affecté à cette livraison.', 403);
      const idx = STEP_ORDER.indexOf(newStatus);
      const cur = STEP_ORDER.indexOf(delivery.status);
      if (idx < 0) return bad(res, 'Statut inconnu.');
      if (idx !== cur + 1 && !(cur === -1 && idx === 0)) return bad(res, `Étape invalide : passez d'abord par les étapes précédentes.`);

      const events = Array.isArray(delivery.events) ? [...delivery.events] : [];
      events.push({ status: newStatus, at: new Date().toISOString(), note: b.note ? String(b.note).slice(0, 200) : undefined });

      const upd = {
        status: newStatus,
        events,
        updated_at: new Date().toISOString(),
      };
      if (b.lat != null && b.lng != null) {
        upd.current_lat = Number(b.lat);
        upd.current_lng = Number(b.lng);
      }
      if (newStatus === 'reception_confirmee') {
        upd.recipient_name = b.recipient_name ? String(b.recipient_name).slice(0, 120) : delivery.recipient_name;
        upd.proof_url = b.proof_url || delivery.proof_url;
      }
      const { data, error } = await supabase.from('deliveries').update(upd).eq('id', delivery.id).select().single();
      if (error) throw error;

      // Synchronisation des entités liées + notifications
      if (delivery.type === 'commande_client' && delivery.order_id) {
        if (newStatus === 'acceptee') {
          const { data: ord } = await supabase.from('orders').select('ref, depot_id').eq('id', delivery.order_id).maybeSingle();
          if (ord?.depot_id) {
            const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', ord.depot_id).maybeSingle();
            await notifyUser({ email: dep?.owner_email, title: 'Mission acceptée', body: `Le livreur a accepté la livraison de la commande ${ord.ref}.`, link: '/depot/commandes', type: 'order' });
          }
        }
        if (newStatus === 'transport') {
          await supabase.from('orders').update({ status: 'en_livraison', updated_at: new Date().toISOString() }).eq('id', delivery.order_id);
        }
        if (newStatus === 'reception_confirmee') {
          const { data: ord } = await supabase.from('orders').update({ status: 'livree', updated_at: new Date().toISOString() }).eq('id', delivery.order_id).select().single();
          if (ord) {
            await notifyUser({
              userId: ord.client_id,
              title: 'Commande livrée',
              body: `Votre commande ${ord.ref} a été livrée${b.recipient_name ? ` et réceptionnée par ${b.recipient_name}` : ''}.`,
              link: `/suivi/${ord.ref}`, type: 'order',
            });
          }
          if (ord?.depot_id) {
            const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', ord.depot_id).maybeSingle();
            await notifyUser({ email: dep?.owner_email, title: 'Livraison terminée', body: `La livraison de la commande ${ord.ref} est confirmée.`, link: '/depot/commandes', type: 'order' });
          }
        }
      }
      if (delivery.type === 'approvisionnement' && delivery.supply_id) {
        if (newStatus === 'transport') {
          await supabase.from('supplies').update({ status: 'en_transport', updated_at: new Date().toISOString() }).eq('id', delivery.supply_id);
        }
        if (newStatus === 'reception_confirmee') {
          const { data: sup } = await supabase.from('supplies').update({ status: 'livree', updated_at: new Date().toISOString() }).eq('id', delivery.supply_id).select().single();
          if (sup) {
            const { data: dep } = await supabase.from('depots').select('owner_email, name').eq('id', sup.depot_id).maybeSingle();
            await notifyUser({
              email: dep?.owner_email,
              title: 'Approvisionnement livré',
              body: `Votre approvisionnement ${sup.ref} est arrivé. Confirmez la réception pour mettre à jour votre stock.`,
              link: '/depot/approvisionnements', type: 'supply',
            });
          }
        }
      }

      return res.status(200).json(data);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('deliveries:', err);
    return bad(res, err.message, 500);
  }
}

async function enrichDeliveries(deliveries) {
  if (!deliveries?.length) return [];
  const orderIds = deliveries.map((d) => d.order_id).filter(Boolean);
  const supplyIds = deliveries.map((d) => d.supply_id).filter(Boolean);
  const truckIds = deliveries.map((d) => d.truck_id).filter(Boolean);
  const driverIds = [...new Set(deliveries.map((d) => d.driver_id).filter(Boolean))];
  const [ordersRes, suppliesRes, trucksRes, driversRes] = await Promise.all([
    orderIds.length ? supabase.from('orders').select('id, ref, status, city, commune, quartier, delivery_address, dest_lat, dest_lng, note, total, client_id, depot_id').in('id', orderIds) : Promise.resolve({ data: [] }),
    supplyIds.length ? supabase.from('supplies').select('*').in('id', supplyIds) : Promise.resolve({ data: [] }),
    truckIds.length ? supabase.from('trucks').select('*').in('id', truckIds) : Promise.resolve({ data: [] }),
    driverIds.length ? supabase.from('profiles').select('id, full_name, phone').in('id', driverIds) : Promise.resolve({ data: [] }),
  ]);
  let depotsRes = { data: [] };
  const orderDepotIds = [...new Set((ordersRes.data || []).map((o) => o.depot_id).filter(Boolean))];
  if (orderDepotIds.length) {
    depotsRes = await supabase.from('depots').select('id, name, phone, city, commune').in('id', orderDepotIds);
  }

  // Jointures manuelles pour les approvisionnements (products / depots / suppliers)
  const supIds = [...new Set((suppliesRes.data || []).flatMap((s) => [s.product_id, s.depot_id, s.supplier_id]).filter(Boolean))];
  const [supProducts, supDepots, supSuppliers] = supIds.length
    ? await Promise.all([
        supabase.from('products').select('id, brand, capacity_kg, color').in('id', supIds),
        supabase.from('depots').select('id, name, city, phone, owner_email, lat, lng').in('id', supIds),
        supabase.from('suppliers').select('id, name, phone, city, lat, lng').in('id', supIds),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const spMap = Object.fromEntries((supProducts.data || []).map((p) => [p.id, p]));
  const sdMap = Object.fromEntries((supDepots.data || []).map((d) => [d.id, d]));
  const ssMap = Object.fromEntries((supSuppliers.data || []).map((s) => [s.id, s]));
  const supMap = Object.fromEntries(
    (suppliesRes.data || []).map((s) => {
      const product = spMap[s.product_id] || null;
      const depot = sdMap[s.depot_id] || null;
      const supplier = ssMap[s.supplier_id] || null;
      return [s.id, { ...s, product, depot, supplier, products: product, depots: depot, suppliers: supplier }];
    })
  );
  const oMap = Object.fromEntries((ordersRes.data || []).map((o) => [o.id, o]));
  const sMap = supMap;
  const tMap = Object.fromEntries((trucksRes.data || []).map((t) => [t.id, t]));
  const dMap = Object.fromEntries((driversRes.data || []).map((d) => [d.id, d]));
  const depMap = Object.fromEntries((depotsRes.data || []).map((d) => [d.id, d]));
  return deliveries.map((d) => ({
    ...d,
    order: d.order_id ? (oMap[d.order_id] ? { ...oMap[d.order_id], depot: depMap[oMap[d.order_id].depot_id] || null } : null) : null,
    supply: d.supply_id ? sMap[d.supply_id] || null : null,
    truck: d.truck_id ? tMap[d.truck_id] || null : null,
    driver: d.driver_id ? dMap[d.driver_id] || null : null,
  }));
}
