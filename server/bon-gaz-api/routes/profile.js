import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, assignableRole } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  const ctx = await getAuth(req);
  if (!ctx) return bad(res, 'Authentification requise.', 401);
  const { user } = ctx;

  try {
    if (req.method === 'POST') {
      // Provisionnement du profil et du rôle choisi à l'inscription.
      const body = req.body || {};
      let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      const chosenRole = body.role || user.user_metadata?.role;

      if (!profile) {
        const role = DEMO_OR_CHOSEN(user.email, chosenRole);
        const ins = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            email: user.email,
            full_name: body.full_name || user.user_metadata?.full_name || (user.email || 'utilisateur').split('@')[0],
            phone: body.phone || user.user_metadata?.phone || null,
            city: body.city || user.user_metadata?.city || null,
            role,
          })
          .select()
          .single();
        if (ins.error) throw ins.error;
        profile = ins.data;
      } else if (chosenRole && profile.role === 'client' && user.user_metadata?.role === chosenRole) {
        // Répare le profil par défaut créé par le premier événement de connexion.
        // Le rôle reste limité par assignableRole : un compte admin ne peut pas être choisi.
        const created = new Date(user.created_at).getTime();
        if (Date.now() - created < 15 * 60 * 1000) {
          const upd = await supabase
            .from('profiles')
            .update({
              role: assignableRole(chosenRole),
              full_name: body.full_name || user.user_metadata?.full_name || profile.full_name,
              phone: body.phone || user.user_metadata?.phone || profile.phone,
              city: body.city || user.user_metadata?.city || profile.city,
            })
            .eq('id', user.id)
            .select()
            .single();
          if (upd.error) throw upd.error;
          profile = upd.data;
        }
      }

      // Création idempotente de la fiche dépôt. Les métadonnées Supabase
      // permettent de terminer l'inscription après confirmation de l'email.
      if (profile?.role === 'depot') {
        const existingDepot = await getMyDepot({ user });
        const metadata = user.user_metadata || {};
        const depotName = String(body.depot_name || metadata.depot_name || '').trim();
        const city = String(body.city || metadata.city || '').trim();
        if (!existingDepot && depotName.length >= 3 && city) {
          const { error: depotError } = await supabase.from('depots').insert({
            owner_id: user.id,
            owner_email: user.email,
            name: depotName.slice(0, 120),
            city: city.slice(0, 80),
            commune: String(body.depot_commune || metadata.depot_commune || '').slice(0, 80) || null,
            quartier: String(body.depot_quartier || metadata.depot_quartier || '').slice(0, 120) || null,
            address: String(body.depot_address || metadata.depot_address || '').slice(0, 200) || null,
            phone: String(body.phone || metadata.phone || '').slice(0, 30) || null,
            opening_hours: String(body.depot_opening_hours || metadata.depot_opening_hours || '').slice(0, 120) || null,
            lat: 0,
            lng: 0,
            is_verified: false,
            is_demo: false,
          });
          if (depotError && depotError.code !== '23505') throw depotError;
        }
      }


      // Création idempotente de la fiche fournisseur après confirmation email.
      if (profile?.role === 'fournisseur') {
        const existingSupplier = await getMySupplier({ user });
        const metadata = user.user_metadata || {};
        const supplierName = String(body.supplier_name || metadata.supplier_name || '').trim();
        const city = String(body.city || metadata.city || '').trim();
        if (!existingSupplier && supplierName.length >= 3 && city) {
          const { data: supplier, error: supplierError } = await supabase.from('suppliers').insert({
            owner_id: user.id,
            owner_email: user.email,
            name: supplierName.slice(0, 120),
            city: city.slice(0, 80),
            address: String(body.supplier_address || metadata.supplier_address || '').slice(0, 200) || null,
            phone: String(body.phone || metadata.phone || '').slice(0, 30) || null,
            contact_email: String(body.supplier_contact_email || metadata.supplier_contact_email || user.email || '').slice(0, 160) || null,
            is_verified: false,
            is_demo: false,
          }).select().single();
          if (supplierError && supplierError.code !== '23505') throw supplierError;
          const supplierId = supplier?.id || (await getMySupplier({ user }))?.id;
          if (supplierId) {
            const { error: linkError } = await supabase.from('profiles').update({ supplier_id: supplierId }).eq('id', user.id);
            if (linkError) throw linkError;
            const refreshed = await supabase.from('profiles').select('*').eq('id', user.id).single();
            if (refreshed.error) throw refreshed.error;
            profile = refreshed.data;
          }
        } else if (existingSupplier && profile.supplier_id !== existingSupplier.id) {
          const { error: linkError } = await supabase.from('profiles').update({ supplier_id: existingSupplier.id }).eq('id', user.id);
          if (linkError) throw linkError;
          profile = { ...profile, supplier_id: existingSupplier.id };
        }
      }

      return res.status(200).json({ profile });
    }

    if (req.method === 'GET') {
      const depot = await getMyDepot(ctx);
      const supplier = await getMySupplier(ctx);
      return res.status(200).json({ profile: ctx.profile, depot, supplier });
    }

    if (req.method === 'PUT') {
      const { full_name, phone, city } = req.body || {};
      const upd = {
        ...(full_name !== undefined ? { full_name: String(full_name).slice(0, 120) } : {}),
        ...(phone !== undefined ? { phone: String(phone).slice(0, 30) } : {}),
        ...(city !== undefined ? { city: String(city).slice(0, 80) } : {}),
      };
      const { data, error } = await supabase.from('profiles').update(upd).eq('id', user.id).select().single();
      if (error) throw error;
      return res.status(200).json({ profile: data });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('profile:', err);
    return bad(res, err.message, 500);
  }
}

function DEMO_OR_CHOSEN(email, chosen) {
  const demo = {
    'demo@bongaz.ci': 'client',
    'depot@bongaz.ci': 'depot',
    'depot2@bongaz.ci': 'depot',
    'fournisseur@bongaz.ci': 'fournisseur',
    'chauffeur@bongaz.ci': 'chauffeur',
  };
  if (demo[email]) return demo[email];
  return assignableRole(chosen);
}
