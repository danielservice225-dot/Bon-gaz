import supabase, { cors, getAuth, getMySupplier, bad, notifyUser } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  const ctx = await getAuth(req);
  if (!ctx) return bad(res, 'Authentification requise.', 401);
  if (ctx.profile.role !== 'fournisseur' && ctx.profile.role !== 'admin') return bad(res, 'Réservé aux fournisseurs.', 403);
  const mine = await getMySupplier(ctx);
  if (!mine && ctx.profile.role === 'fournisseur') return bad(res, 'Aucune entreprise associée à votre compte.', 403);

  try {
    if (req.method === 'GET') {
      const { data: trucks } = await supabase.from('trucks').select('*').eq('supplier_id', mine.id).order('created_at');
      const { data: drivers } = await supabase
        .from('profiles').select('id, full_name, email, phone, city, is_active, supplier_id')
        .eq('role', 'chauffeur').or(`supplier_id.eq.${mine.id},supplier_id.is.null`).limit(100);
      return res.status(200).json({ trucks: trucks || [], drivers: drivers || [], supplier: mine });
    }

    if (req.method === 'POST') {
      const { plate, model, capacity_kg } = req.body || {};
      if (!plate) return bad(res, 'Immatriculation requise.');
      if (capacity_kg != null && (Number(capacity_kg) < 0 || Number(capacity_kg) > 100000)) return bad(res, 'Capacité invalide.');
      const { data, error } = await supabase
        .from('trucks')
        .insert({ supplier_id: mine.id, plate: String(plate).slice(0, 30).toUpperCase(), model: model ? String(model).slice(0, 60) : null, capacity_kg: capacity_kg != null ? Number(capacity_kg) : null, status: 'disponible' })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PATCH') {
      const b = req.body || {};

      // Lier / délier un chauffeur existant (créé via inscription)
      if (b.action === 'link_driver') {
        const email = String(b.email || '').trim().toLowerCase();
        if (!email) return bad(res, 'Email du chauffeur requis.');
        const { data: prof } = await supabase.from('profiles').select('id, role, email').eq('email', email).maybeSingle();
        if (!prof) return bad(res, "Aucun compte BON GAZ avec cet email. Le chauffeur doit d'abord s'inscrire.", 404);
        if (prof.role !== 'chauffeur') return bad(res, "Ce compte n'a pas le rôle chauffeur.");
        const { error } = await supabase.from('profiles').update({ supplier_id: mine.id }).eq('id', prof.id);
        if (error) throw error;
        await notifyUser({ userId: prof.id, title: 'Chauffeur lié à une entreprise', body: `Vous êtes maintenant rattaché à ${mine.name}.`, link: '/chauffeur', type: 'info' });
        return res.status(200).json({ ok: true });
      }
      if (b.action === 'unlink_driver') {
        const { error } = await supabase.from('profiles').update({ supplier_id: null }).eq('id', b.profile_id).eq('role', 'chauffeur');
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }

      // Mise à jour d'un camion
      if (!b.id) return bad(res, 'Camion requis.');
      const { data: truck } = await supabase.from('trucks').select('*').eq('id', b.id).maybeSingle();
      if (!truck) return bad(res, 'Camion introuvable.', 404);
      if (truck.supplier_id !== mine.id && ctx.profile.role !== 'admin') return bad(res, "Ce camion n'appartient pas à votre entreprise.", 403);
      const upd = {};
      if (b.plate) upd.plate = String(b.plate).slice(0, 30).toUpperCase();
      if (b.model !== undefined) upd.model = b.model ? String(b.model).slice(0, 60) : null;
      if (b.capacity_kg !== undefined) upd.capacity_kg = b.capacity_kg != null ? Number(b.capacity_kg) : null;
      if (b.status && ['disponible', 'en_mission', 'maintenance'].includes(b.status)) upd.status = b.status;
      if (b.driver_id !== undefined) upd.driver_id = b.driver_id || null;
      const { data, error } = await supabase.from('trucks').update(upd).eq('id', truck.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return bad(res, 'Camion requis.');
      const { data: truck } = await supabase.from('trucks').select('*').eq('id', id).maybeSingle();
      if (!truck) return bad(res, 'Camion introuvable.', 404);
      if (truck.supplier_id !== mine.id && ctx.profile.role !== 'admin') return bad(res, "Ce camion n'appartient pas à votre entreprise.", 403);
      const { data: active } = await supabase.from('deliveries').select('id').eq('truck_id', id).in('status', ['planifiee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement']).limit(1);
      if (active && active.length) return bad(res, 'Ce camion est affecté à une livraison en cours.');
      const { error } = await supabase.from('trucks').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('fleet:', err);
    return bad(res, err.message, 500);
  }
}
