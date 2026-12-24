import crypto from 'node:crypto';
import supabase, { cors, getAuth, getMyDepot, bad, makeRef, notifyUser } from './helpers.js';

const safeRequest = (value) => { if (!value) return value; const { pickup_code_hash, delivery_code_hash, ...safe } = value; return safe; };
const codeHash = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const makeCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
const isAdmin = (ctx) => ctx.profile.role === 'admin';
async function verifiedDriver(userId) {
  const { data } = await supabase.from('driver_verifications').select('status,document_expires_on').eq('user_id', userId).maybeSingle();
  return !!data && data.status === 'approved' && data.document_expires_on >= new Date().toISOString().slice(0, 10);
}
async function canSee(ctx, row) {
  if (isAdmin(ctx) || row.client_id === ctx.user.id || row.assigned_driver_id === ctx.user.id) return true;
  if (ctx.profile.role === 'depot') {
    const depot = await getMyDepot(ctx);
    return !!depot && depot.id === row.depot_id;
  }
  return false;
}
export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    const role = ctx.profile.role;

    if (req.method === 'GET') {
      let query = supabase.from('refill_requests').select('id,ref,client_id,depot_id,cylinder_brand,cylinder_color,capacity_kg,cylinder_photo_path,notes,status,quoted_price,quoted_at,accepted_at,pickup_mode,delivery_fee,assigned_driver_id,created_at,updated_at,depots(id,name,city,commune,quartier,address,phone,lat,lng)').order('created_at', { ascending: false }).limit(150);
      if (role === 'client') query = query.eq('client_id', ctx.user.id);
      else if (role === 'depot') {
        const depot = await getMyDepot(ctx);
        if (!depot) return res.status(200).json([]);
        query = query.eq('depot_id', depot.id);
      } else if (role === 'chauffeur') {
        if (!await verifiedDriver(ctx.user.id)) return bad(res, 'Votre identité doit être vérifiée avant de consulter les missions.', 403);
        query = query.or('status.eq.ready,and(status.eq.driver_assigned,assigned_driver_id.eq.' + ctx.user.id + ')');
      } else if (role !== 'admin') return bad(res, 'Accès refusé.', 403);
      const { data, error } = await query;
      if (error) throw error;
      const clientIds = [...new Set((data || []).map((item) => item.client_id))];
      const { data: clients } = clientIds.length ? await supabase.from('profiles').select('id,full_name,phone').in('id', clientIds) : { data: [] };
      const clientMap = Object.fromEntries((clients || []).map((item) => [item.id, item]));
      return res.status(200).json((data || []).map((item) => ({ ...item, client: (role === 'admin' || role === 'depot' || item.assigned_driver_id === ctx.user.id) ? clientMap[item.client_id] || null : null })));
    }

    if (req.method === 'POST') {
      if (role !== 'client') return bad(res, 'Seuls les clients peuvent demander une recharge.', 403);
      const b = req.body || {};
      const depotId = Number(b.depot_id), capacity = Number(b.capacity_kg);
      if (!Number.isInteger(depotId) || !Number.isFinite(capacity) || capacity <= 0 || capacity > 100) return bad(res, 'Dépôt et poids de bouteille valides requis.');
      if (!String(b.cylinder_color || '').trim()) return bad(res, 'La couleur de la bouteille est obligatoire.');
      const { data: depot } = await supabase.from('depots').select('id,is_verified,is_demo').eq('id', depotId).maybeSingle();
      if (!depot || !depot.is_verified || depot.is_demo) return bad(res, 'Ce dépôt n’est pas disponible pour les demandes de recharge.', 404);
      const { data, error } = await supabase.from('refill_requests').insert({
        ref: makeRef('RCH'), client_id: ctx.user.id, depot_id: depotId,
        cylinder_brand: String(b.cylinder_brand || '').trim().slice(0,100) || null,
        cylinder_color: String(b.cylinder_color).trim().slice(0,40),
        capacity_kg: capacity, cylinder_photo_path: String(b.cylinder_photo_path || '').slice(0,500) || null,
        notes: String(b.notes || '').slice(0,500) || null,
      }).select('*').single();
      if (error) throw error;
      const { data: d } = await supabase.from('depots').select('owner_id,owner_email,name').eq('id', depotId).maybeSingle();
      await notifyUser({ userId: d?.owner_id, email: d?.owner_email, title: 'Nouvelle demande de recharge', body: 'Demande ' + data.ref + ' · ' + capacity + ' kg · ' + b.cylinder_color, link: '/depot/recharges', type: 'refill' });
      return res.status(201).json({ request: safeRequest(data) });
    }

    if (req.method === 'PATCH') {
      const b = req.body || {};
      const id = Number(b.id);
      if (!Number.isInteger(id)) return bad(res, 'Demande invalide.');
      const { data: row, error: readError } = await supabase.from('refill_requests').select('*').eq('id', id).maybeSingle();
      if (readError) throw readError;
      if (!row) return bad(res, 'Demande introuvable.', 404);

      if (b.action === 'quote') {
        if (role !== 'depot') return bad(res, 'Action réservée au dépôt.', 403);
        const depot = await getMyDepot(ctx);
        const price = Number(b.quoted_price);
        if (!depot || depot.id !== row.depot_id || row.status !== 'pending' || !Number.isFinite(price) || price <= 0) return bad(res, 'Devis invalide ou demande non modifiable.', 409);
        const deliveryFee = b.delivery_fee == null ? 0 : Number(b.delivery_fee);
        if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 10000000) return bad(res, 'Frais de livraison invalides.');
        const { data, error } = await supabase.from('refill_requests').update({ quoted_price: price, delivery_fee: deliveryFee, status: 'quoted', quoted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'pending').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'Cette demande vient déjà d’être modifiée.', 409);
        await notifyUser({ userId: row.client_id, title: 'Prix de recharge disponible', body: 'Le dépôt a proposé ' + price + ' FCFA pour ' + row.capacity_kg + ' kg. Consultez votre demande.', link: '/mes-recharges', type: 'refill' });
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'accept_quote') {
        if (role !== 'client' || row.client_id !== ctx.user.id || row.status !== 'quoted') return bad(res, 'Vous ne pouvez pas accepter ce devis.', 403);
        if (!['pickup','delivery'].includes(b.pickup_mode)) return bad(res, 'Choisissez le retrait ou la livraison.');
        const pickupCode = makeCode();
        const deliveryCode = b.pickup_mode === 'delivery' ? makeCode() : null;
        const { data, error } = await supabase.from('refill_requests').update({
          status: 'accepted', pickup_mode: b.pickup_mode, delivery_fee: b.pickup_mode === 'delivery' ? row.delivery_fee : 0,
          accepted_at: new Date().toISOString(), pickup_code_hash: codeHash(pickupCode),
          delivery_code_hash: deliveryCode ? codeHash(deliveryCode) : null,
          pickup_code_issued_at: new Date().toISOString(), delivery_code_issued_at: deliveryCode ? new Date().toISOString() : null, updated_at: new Date().toISOString(),
        }).eq('id', id).eq('status', 'quoted').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'Ce devis vient déjà d’être accepté ou modifié.', 409);
        const { data: depot } = await supabase.from('depots').select('owner_id,owner_email,name').eq('id', row.depot_id).maybeSingle();
        await notifyUser({ userId: depot?.owner_id, email: depot?.owner_email, title: 'Recharge acceptée — code de remise au livreur', body: 'Demande ' + row.ref + ' · code de retrait à communiquer au livreur : ' + pickupCode, link: '/depot/recharges', type: 'refill' });
        return res.status(200).json({ request: safeRequest(data), pickup_code: pickupCode, delivery_code: deliveryCode });
      }

      if (b.action === 'mark_ready') {
        if (role !== 'depot') return bad(res, 'Action réservée au dépôt.', 403);
        const depot = await getMyDepot(ctx);
        if (!depot || depot.id !== row.depot_id || row.status !== 'accepted') return bad(res, 'Demande non éligible.', 409);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'ready', updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'accepted').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'La demande a déjà changé de statut.', 409);
        await notifyUser({ userId: row.client_id, title: 'Bouteille rechargée', body: 'Votre bouteille est prête au dépôt.', link: '/mes-recharges', type: 'refill' });
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'accept_delivery') {
        if (role !== 'chauffeur' || row.status !== 'ready' || row.pickup_mode !== 'delivery' || row.assigned_driver_id) return bad(res, 'Cette mission n’est plus disponible.', 409);
        if (!await verifiedDriver(ctx.user.id)) return bad(res, 'Pièce d’identité non validée ou expirée.', 403);
        const [{ data: activeRefills }, { data: activeDeliveries }] = await Promise.all([
          supabase.from('refill_requests').select('id').eq('assigned_driver_id', ctx.user.id).in('status', ['driver_assigned','picked_up']).limit(1),
          supabase.from('deliveries').select('id').eq('driver_id', ctx.user.id).neq('status', 'reception_confirmee').limit(1),
        ]);
        if ((activeRefills || []).length || (activeDeliveries || []).length) return bad(res, 'Terminez votre mission en cours avant d’en accepter une nouvelle.', 409);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'driver_assigned', assigned_driver_id: ctx.user.id, updated_at: new Date().toISOString() }).eq('id', id).is('assigned_driver_id', null).eq('status','ready').select('*').maybeSingle();
        if (error?.code === '23505') return bad(res, 'Vous avez déjà une mission de recharge en cours.', 409);
        if (error) throw error;
        if (!data) return bad(res, 'Un autre livreur vient de prendre cette mission.', 409);
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'pickup') {
        if (role !== 'chauffeur' || row.assigned_driver_id !== ctx.user.id || row.status !== 'driver_assigned') return bad(res, 'Mission non autorisée.', 403);
        if (codeHash(b.code) !== row.pickup_code_hash) return bad(res, 'Code de retrait incorrect.', 400);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'picked_up', updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'driver_assigned').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'La mission a déjà changé de statut.', 409);
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'deliver') {
        if (role !== 'chauffeur' || row.assigned_driver_id !== ctx.user.id || row.status !== 'picked_up') return bad(res, 'Mission non autorisée.', 403);
        if (codeHash(b.code) !== row.delivery_code_hash) return bad(res, 'Code de réception incorrect.', 400);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'delivered', updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'picked_up').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'La mission a déjà changé de statut.', 409);
        await notifyUser({ userId: row.client_id, title: 'Bouteille livrée', body: 'Votre livraison ' + row.ref + ' est terminée.', link: '/mes-recharges', type: 'refill' });
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'collect') {
        if (role !== 'client' || row.client_id !== ctx.user.id || row.status !== 'ready' || row.pickup_mode !== 'pickup') return bad(res, 'Retrait non autorisé.', 403);
        if (codeHash(b.code) !== row.pickup_code_hash) return bad(res, 'Code de retrait incorrect.', 400);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'collected', updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'ready').select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'La bouteille a déjà été récupérée.', 409);
        return res.status(200).json({ request: safeRequest(data) });
      }

      if (b.action === 'reject') {
        if (role !== 'depot') return bad(res, 'Action réservée au dépôt.', 403);
        const depot = await getMyDepot(ctx);
        if (!depot || depot.id !== row.depot_id || !['pending','quoted'].includes(row.status)) return bad(res, 'Demande non modifiable.', 409);
        const { data, error } = await supabase.from('refill_requests').update({ status: 'rejected', updated_at: new Date().toISOString() }).eq('id', id).in('status', ['pending','quoted']).select('*').maybeSingle();
        if (error) throw error;
        if (!data) return bad(res, 'La demande a déjà changé de statut.', 409);
        await notifyUser({ userId: row.client_id, title: 'Demande de recharge refusée', body: 'Le dépôt ne peut pas traiter votre demande ' + row.ref + '.', link: '/mes-recharges', type: 'refill' });
        return res.status(200).json({ request: safeRequest(data) });
      }
      return bad(res, 'Action inconnue.');
    }
    return bad(res, 'Méthode non autorisée.', 405);
  } catch (error) {
    console.error('refills:', error);
    return bad(res, 'Impossible de traiter la demande de recharge.', 500);
  }
}
