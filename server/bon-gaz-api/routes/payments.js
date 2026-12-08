import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad } from './helpers.js';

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
      // Aucun prestataire de paiement n'est encore raccordé : ne jamais marquer une transaction comme payée sans confirmation réelle.
      return bad(res, 'Le paiement numérique n’est pas encore disponible. Choisissez le règlement directement auprès du dépôt.', 503);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('payments:', err);
    return bad(res, err.message, 500);
  }
}
