import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, notifyUser } from './helpers.js';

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
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (!['depot', 'fournisseur'].includes(ctx.profile.role)) return bad(res, 'Abonnements réservés aux dépôts et fournisseurs.', 403);
      const { plan_id } = req.body || {};
      if (!plan_id) return bad(res, 'Formule requise.');
      const { data: plan } = await supabase.from('plans').select('*').eq('id', Number(plan_id)).maybeSingle();
      if (!plan) return bad(res, 'Formule introuvable.', 404);

      const ends = new Date();
      ends.setMonth(ends.getMonth() + 1);
      const { data, error } = await supabase
        .from('subscriptions')
        .insert({
          owner_id: ctx.user.id,
          owner_email: ctx.user.email,
          plan: plan.name,
          amount: plan.price,
          status: 'actif',
          started_at: new Date().toISOString(),
          ends_at: ends.toISOString(),
        })
        .select()
        .single();
      if (error) throw error;

      if (plan.price > 0) {
        await supabase.from('transactions').insert({
          type: 'abonnement', method: null, amount: plan.price, status: 'en_attente',
          reference: 'ABO-' + Date.now().toString(36).toUpperCase(), is_demo: true,
          depot_id: ctx.profile.role === 'depot' ? (await getMyDepot(ctx))?.id ?? null : null,
          supplier_id: ctx.profile.role === 'fournisseur' ? (await getMySupplier(ctx))?.id ?? null : null,
        });
      }
      await notifyUser({
        userId: ctx.user.id,
        title: 'Abonnement activé (démonstration)',
        body: `Formule ${plan.name} active jusqu'au ${ends.toLocaleDateString('fr-FR')}. Facturation réelle : à configurer.`,
        link: ctx.profile.role === 'depot' ? '/depot/infos' : '/fournisseur/infos',
        type: 'subscription',
      });
      return res.status(201).json({ subscription: data, notice: 'Abonnement enregistré en mode démonstration. La facturation réelle nécessite un connecteur de paiement.' });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('subscriptions:', err);
    return bad(res, err.message, 500);
  }
}
