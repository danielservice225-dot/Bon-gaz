import supabase, { cors, getAuth, bad, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role === 'admin') {
        const { data, error } = await supabase.from('complaints').select('*').order('created_at', { ascending: false }).limit(200);
        if (error) throw error;
        return res.status(200).json(data);
      }
      const { data, error } = await supabase.from('complaints').select('*').eq('user_id', ctx.user.id).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      const { order_id, subject, message } = req.body || {};
      if (!subject || !message) return bad(res, 'Objet et message requis.');
      if (String(message).length < 10) return bad(res, 'Décrivez votre réclamation en quelques mots (10 caractères minimum).');
      const { data, error } = await supabase
        .from('complaints')
        .insert({
          order_id: order_id ? Number(order_id) : null,
          user_id: ctx.user.id,
          subject: String(subject).slice(0, 150),
          message: String(message).slice(0, 2000),
          status: 'ouverte',
        })
        .select()
        .single();
      if (error) throw error;
      const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'admin').limit(5);
      for (const a of admins || []) {
        await notifyUser({ userId: a.id, title: 'Nouvelle réclamation', body: `${subject} — par ${ctx.profile.full_name}`, link: '/admin/reclamations', type: 'complaint' });
      }
      return res.status(201).json(data);
    }

    if (req.method === 'PATCH') {
      const ctx = await getAuth(req);
      if (!ctx) return bad(res, 'Authentification requise.', 401);
      if (ctx.profile.role !== 'admin') return bad(res, 'Réservé aux administrateurs.', 403);
      const { id, status, response } = req.body || {};
      if (!id) return bad(res, 'Réclamation requise.');
      const upd = {};
      if (status && ['ouverte', 'en_cours', 'resolue'].includes(status)) upd.status = status;
      if (response !== undefined) upd.response = response ? String(response).slice(0, 2000) : null;
      const { data, error } = await supabase.from('complaints').update(upd).eq('id', id).select().single();
      if (error) throw error;
      if (response) {
        await notifyUser({
          userId: data.user_id,
          title: 'Réponse à votre réclamation',
          body: `${data.subject} : ${String(response).slice(0, 140)}`,
          link: '/profil', type: 'complaint',
        });
      }
      return res.status(200).json(data);
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('complaints:', err);
    return bad(res, err.message, 500);
  }
}
