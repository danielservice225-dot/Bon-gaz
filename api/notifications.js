import supabase, { cors, getAuth, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', ctx.user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      const unread = (data || []).filter((n) => !n.is_read).length;
      return res.status(200).json({ items: data || [], unread });
    }

    if (req.method === 'PATCH') {
      const b = req.body || {};
      if (b.all) {
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', ctx.user.id).eq('is_read', false);
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }
      if (!b.id) return bad(res, 'Notification requise.');
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', b.id).eq('user_id', ctx.user.id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('notifications:', err);
    return bad(res, err.message, 500);
  }
}
