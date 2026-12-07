import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const role = ctx.profile.role;

      if (role === 'client') {
        const { data: orders } = await supabase.from('orders').select('id').eq('client_id', ctx.user.id).limit(200);
        const ids = (orders || []).map((o) => o.id);
        if (!ids.length) return res.status(200).json([]);
        const { data, error } = await supabase.from('transactions').select('*').in('order_id', ids).order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (role === 'depot') {
        const mine = await getMyDepot(ctx);
        if (!mine) return res.status(200).json([]);
        const { data, error } = await supabase.from('transactions').select('*').eq('depot_id', mine.id).order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (role === 'fournisseur') {
        const mine = await getMySupplier(ctx);
        if (!mine) return res.status(200).json([]);
        const { data, error } = await supabase.from('transactions').select('*').eq('supplier_id', mine.id).order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      if (role === 'admin') {
        const { data, error } = await supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        return res.status(200).json(data);
      }
      return res.status(200).json([]);
    }

    if (req.method === 'POST') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'client') return bad(res, 'Réservé aux clients.', 403);
      const { order_id, method } = req.body || {};
      if (!order_id) return bad(res, 'Commande requise.');
      const { data: order } = await supabase.from('orders').select('*').eq('id', Number(order_id)).maybeSingle();
      if (!order) return bad(res, 'Commande introuvable.', 404);
      if (order.client_id !== ctx.user.id) return bad(res, 'Cette commande ne vous appartient pas.', 403);
      if (order.payment_status === 'paye') return bad(res, 'Cette commande est déjà marquée payée.');

      // Aucune intégration mobile money réelle : la transaction est enregistrée
      // en DÉMONSTRATION et la commande reste « à confirmer » côté dépôt.
      const { data: existing } = await supabase
        .from('transactions').select('id').eq('order_id', order.id).eq('type', 'paiement').maybeSingle();
      if (existing) {
        await supabase.from('transactions')
          .update({ status: 'paye', method: method || order.payment_method, is_demo: true, reference: 'DEMO-' + Date.now().toString(36).toUpperCase() })
          .eq('id', existing.id);
      } else {
        await supabase.from('transactions').insert({
          order_id: order.id, depot_id: order.depot_id, type: 'paiement',
          method: method || order.payment_method, amount: order.total,
          status: 'paye', reference: 'DEMO-' + Date.now().toString(36).toUpperCase(), is_demo: true,
        });
      }
      await supabase.from('orders').update({ payment_status: 'paye', updated_at: new Date().toISOString() }).eq('id', order.id);
      const { data: dep } = await supabase.from('depots').select('owner_email').eq('id', order.depot_id).maybeSingle();
      await notifyUser({
        email: dep?.owner_email,
        title: 'Paiement (démonstration) enregistré',
        body: `Commande ${order.ref} : paiement ${method || order.payment_method} enregistré en mode démonstration. Aucun montant réel n'a été débité.`,
        link: '/depot/commandes', type: 'payment',
      });
      return res.status(200).json({
        ok: true,
        notice: 'Mode démonstration : aucun connecteur mobile money n\'est encore configuré, aucun montant n\'a été débité. Le dépôt voit la commande comme « paiement démonstration ».',
      });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('payments:', err);
    return bad(res, err.message, 500);
  }
}
