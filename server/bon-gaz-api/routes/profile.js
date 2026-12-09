import supabase, { cors, getAuth, getMyDepot, getMySupplier, bad, assignableRole } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  const ctx = await getAuth(req, { createProfile: false });
  if (!ctx) return bad(res, 'Authentification requise.', 401);
  const { user } = ctx;

  try {
    if (req.method === 'POST') {
      // Provisionnement du profil et du rôle choisi à l'inscription.
      const body = req.body || {};
      let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      // Un profil déjà existant peut être relu sans envoyer de nouveau questionnaire.
      if (profile && !body.role) return res.status(200).json({ profile });
      const allowedRoles = ['client', 'depot', 'fournisseur', 'chauffeur'];
      const chosenRole = typeof body.role === 'string' ? body.role : '';
      const fullName = String(body.full_name || '').trim();
      const phone = String(body.phone || '').trim();
      const city = String(body.city || '').trim();
      if (!allowedRoles.includes(chosenRole)) return bad(res, 'Choisissez une catégorie valide avant de créer votre profil.', 400);
      if (fullName.length < 3) return bad(res, 'Le nom complet doit contenir au moins 3 caractères.', 400);
      if (phone.replace(/\D/g, '').length !== 10) return bad(res, 'Un numéro ivoirien valide est requis.', 400);
      if (!city) return bad(res, 'La ville est obligatoire.', 400);
      if (chosenRole === 'depot' && String(body.depot_name || '').trim().length < 3) return bad(res, 'Le nom du dépôt doit contenir au moins 3 caractères.', 400);
      if (chosenRole === 'fournisseur' && String(body.supplier_name || '').trim().length < 3) return bad(res, 'La raison sociale doit contenir au moins 3 caractères.', 400);
      if (!profile) {
        const role = assignableRole(chosenRole);
        const ins = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            email: user.email,
            full_name: fullName,
            phone,
            city,
            role,
          })
          .select()
          .single();
        if (ins.error?.code === '23505') {
          const retry = await supabase.from('profiles').select('*').eq('id', user.id).single();
          if (retry.error) throw retry.error;
          if (retry.data.role !== chosenRole) return bad(res, 'Un profil existe déjà avec une autre catégorie.', 409);
          profile = retry.data;
        } else {
          if (ins.error) throw ins.error;
          profile = ins.data;
        }
      } else if (profile.role !== chosenRole) {
        return bad(res, 'Un profil existe déjà avec une autre catégorie. Contactez BON GAZ pour toute correction.', 409);
      }

      // Création idempotente de la fiche dépôt après validation du questionnaire.
      if (profile?.role === 'depot') {
        const existingDepot = await getMyDepot({ user });
        const depotName = String(body.depot_name || '').trim();
        if (!existingDepot && depotName.length >= 3 && city) {
          const { error: depotError } = await supabase.from('depots').insert({
            owner_id: user.id,
            owner_email: user.email,
            name: depotName.slice(0, 120),
            city: city.slice(0, 80),
            commune: String(body.depot_commune || '').slice(0, 80) || null,
            quartier: String(body.depot_quartier || '').slice(0, 120) || null,
            address: String(body.depot_address || '').slice(0, 200) || null,
            phone: String(phone || '').slice(0, 30) || null,
            opening_hours: String(body.depot_opening_hours || '').slice(0, 120) || null,
            lat: 0,
            lng: 0,
            is_verified: false,
            is_demo: false,
          });
          if (depotError && depotError.code !== '23505') throw depotError;
        }
      }


      // Création idempotente de la fiche fournisseur après validation du questionnaire.
      if (profile?.role === 'fournisseur') {
        const existingSupplier = await getMySupplier({ user });
        const supplierName = String(body.supplier_name || '').trim();
        if (!existingSupplier && supplierName.length >= 3 && city) {
          const { data: supplier, error: supplierError } = await supabase.from('suppliers').insert({
            owner_id: user.id,
            owner_email: user.email,
            name: supplierName.slice(0, 120),
            city: city.slice(0, 80),
            address: String(body.supplier_address || '').slice(0, 200) || null,
            phone: String(phone || '').slice(0, 30) || null,
            contact_email: String(body.supplier_contact_email || user.email || '').slice(0, 160) || null,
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
