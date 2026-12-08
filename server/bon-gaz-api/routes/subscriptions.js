import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const { data: plans, error } = await supabase.from('plans').select('*').order('price');
      if (error) throw error;
      let mine = null;
      if (['depot', 'fournisseur'].includes(ctx.profile.role)) {
        const entity = ctx.profile.role === 'depot' ? await getMyDepot(ctx) : await getMySupplier(ctx);
        if (entity) {
          const { data: subs } = await supabase
            .from('subscriptions').select('*')
            .or(`owner_id.eq.${ctx.user.id},owner_email.eq.${ctx.user.email}`)
            .order('started_at', { ascending: false }).limit(1);
          mine = subs?.[0] || null;
        }
      }
      return res.status(200).json({ plans: plans || [], subscription: mine });
    }

    if (req.method === 'POST') {
      return bad(res, 'La souscription en ligne sera activée après validation des tarifs et du prestataire de paiement.', 503);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('subscriptions:', err);
    return bad(res, err.message, 500);
  }
}
