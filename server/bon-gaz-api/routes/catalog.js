import supabase, { cors, getAuth, getMySupplier, getMyDepot, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('products').select('*').order('brand').order('capacity_kg');
      const { brand, capacity, color, q: search, mine } = req.query;
      const ctx = await getAuth(req);
      if (mine === '1') {
        if (!ctx) return bad(res, 'Authentification requise.', 401);
        if (ctx.profile.role !== 'fournisseur') return bad(res, 'Vue réservée aux fournisseurs.', 403);
        const supplier = await getMySupplier(ctx);
        if (!supplier) return bad(res, 'Aucune entreprise fournisseur associée à votre compte.', 403);
        q = q.eq('supplier_id', supplier.id);
      } else {
        if (ctx?.profile?.role !== 'admin') {
          const [{ data: verifiedSuppliers, error: supplierError }, { data: verifiedDepots, error: depotError }] = await Promise.all([
            supabase.from('suppliers').select('id').eq('is_verified', true),
            supabase.from('depots').select('id').eq('is_verified', true),
          ]);
          if (supplierError) throw supplierError;
          if (depotError) throw depotError;
          const supplierIds = new Set((verifiedSuppliers || []).map((row) => row.id));
          const depotIds = new Set((verifiedDepots || []).map((row) => row.id));
          const myDepot = ctx?.profile?.role === 'depot' ? await getMyDepot(ctx) : null;
          const { data, error } = await q.limit(500);
          if (error) throw error;
          const visible = (data || []).filter((product) =>
            (product.supplier_id == null && product.created_by_depot_id == null) ||
            supplierIds.has(product.supplier_id) ||
            depotIds.has(product.created_by_depot_id) ||
            (myDepot && product.created_by_depot_id === myDepot.id)
          );
          if (brand) return res.status(200).json(visible.filter((p) => p.brand === brand).filter((p) => !capacity || Number(p.capacity_kg) === Number(capacity)).filter((p) => !color || p.color.toLowerCase().includes(String(color).toLowerCase())).filter((p) => !search || (p.brand + ' ' + p.color).toLowerCase().includes(String(search).toLowerCase())).slice(0, 300));
          return res.status(200).json(visible.filter((p) => !capacity || Number(p.capacity_kg) === Number(capacity)).filter((p) => !color || p.color.toLowerCase().includes(String(color).toLowerCase())).filter((p) => !search || (p.brand + ' ' + p.color).toLowerCase().includes(String(search).toLowerCase())).sort((a,b) => a.brand.localeCompare(b.brand) || a.capacity_kg-b.capacity_kg).slice(0,300));
        }
      }
      if (brand) q = q.eq('brand', brand);
      if (capacity) q = q.eq('capacity_kg', capacity);
      if (color) q = q.ilike('color', `%${color}%`);
      if (search) q = q.or(`brand.ilike.%${search}%,color.ilike.%${search}%`);
      const { data, error } = await q.limit(300);
      if (error) throw error;
      return res.status(200).json(data);
    }

    // ----- Écritures : fournisseur, dépôt propriétaire ou admin -----
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    const isSupplier = ctx.profile.role === 'fournisseur';
    const isDepot = ctx.profile.role === 'depot';
    const isAdmin = ctx.profile.role === 'admin';
    if (!isSupplier && !isDepot && !isAdmin) return bad(res, 'Réservé aux fournisseurs, dépôts et administrateurs.', 403);

    if (req.method === 'POST') {
      const { brand, capacity_kg, color, description, image_url } = req.body || {};
      if (!brand || !capacity_kg || !color) return bad(res, 'Marque, capacité et couleur sont obligatoires.');
      const capacity = Number(capacity_kg);
      if (!Number.isInteger(capacity) || capacity <= 0 || capacity > 100) return bad(res, 'Capacité invalide (1 à 100 kg).');
      let supplier_id = null;
      let created_by_depot_id = null;
      if (isSupplier) {
        const mine = await getMySupplier(ctx);
        if (!mine) return bad(res, "Aucune entreprise fournisseur associée à votre compte.", 403);
        supplier_id = mine.id;
      } else if (isDepot) {
        const mine = await getMyDepot(ctx);
        if (!mine) return bad(res, 'Aucun dépôt associé à votre compte.', 403);
        const price = Number(req.body?.price);
        const stock = Number(req.body?.stock);
        if (!Number.isFinite(price) || price < 100 || price > 1000000) return bad(res, 'Prix invalide (100 à 1 000 000 FCFA).');
        if (!Number.isInteger(stock) || stock < 0 || stock > 10000) return bad(res, 'Stock invalide.');
        created_by_depot_id = mine.id;

        // Réutiliser une référence déjà publique si elle existe, sinon créer une référence propre à ce dépôt.
        const normalizedBrand = String(brand).trim().slice(0, 60);
        const normalizedColor = String(color).trim().slice(0, 30).toLowerCase();
        const { data: candidates, error: candidateError } = await supabase.from('products')
          .select('id, supplier_id, created_by_depot_id')
          .ilike('brand', normalizedBrand).eq('capacity_kg', capacity).ilike('color', normalizedColor).limit(100);
        if (candidateError) throw candidateError;
        const supplierIds = new Set();
        const depotIds = new Set();
        const [{ data: verifiedSuppliers, error: supplierError }, { data: verifiedDepots, error: depotError }] = await Promise.all([
          supabase.from('suppliers').select('id').eq('is_verified', true),
          supabase.from('depots').select('id').eq('is_verified', true),
        ]);
        if (supplierError) throw supplierError;
        if (depotError) throw depotError;
        (verifiedSuppliers || []).forEach((row) => supplierIds.add(row.id));
        (verifiedDepots || []).forEach((row) => depotIds.add(row.id));
        const reusable = (candidates || []).find((p) =>
          (p.supplier_id == null && p.created_by_depot_id == null) ||
          supplierIds.has(p.supplier_id) || depotIds.has(p.created_by_depot_id) ||
          p.created_by_depot_id === mine.id
        );
        let productId = reusable?.id;
        if (!productId) {
          const { data: created, error: createError } = await supabase.from('products').insert({
            brand: normalizedBrand,
            capacity_kg: capacity,
            color: normalizedColor,
            description: description ? String(description).slice(0, 500) : null,
            image_url: image_url || null,
            supplier_id: null,
            created_by_depot_id,
            is_demo: false,
          }).select().single();
          if (createError) throw createError;
          productId = created.id;
        }
        const { data: existingOffer, error: existingError } = await supabase.from('depot_products')
          .select('id').eq('depot_id', mine.id).eq('product_id', productId).maybeSingle();
        if (existingError) throw existingError;
        if (existingOffer) return bad(res, 'Cette référence est déjà présente dans votre dépôt.');
        const { data: offer, error: offerError } = await supabase.from('depot_products').insert({
          depot_id: mine.id, product_id: productId, price: Math.round(price), stock,
          delivery_available: !!req.body?.delivery_available,
        }).select().single();
        if (offerError) throw offerError;
        return res.status(201).json({ product_id: productId, offer });
      }
      if (req.body?.supplier_id != null && req.body.supplier_id !== '' && isAdmin) {
        supplier_id = Number(req.body.supplier_id);
        if (!Number.isInteger(supplier_id) || supplier_id <= 0) return bad(res, 'Fournisseur invalide.');
        const { data: supplier, error: supplierError } = await supabase.from('suppliers').select('id').eq('id', supplier_id).maybeSingle();
        if (supplierError) throw supplierError;
        if (!supplier) return bad(res, 'Fournisseur introuvable.', 404);
      }
      const { data, error } = await supabase.from('products').insert({
        brand: String(brand).trim().slice(0, 60),
        capacity_kg: capacity,
        color: String(color).trim().slice(0, 30).toLowerCase(),
        description: description ? String(description).slice(0, 500) : null,
        image_url: image_url || null,
        supplier_id,
        created_by_depot_id: null,
        is_demo: false,
      }).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PATCH') {
      const { id, ...fields } = req.body || {};
      if (!id) return bad(res, 'Identifiant requis.');
      const { data: prod } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
      if (!prod) return bad(res, 'Produit introuvable.', 404);
      if (isSupplier) {
        const mine = await getMySupplier(ctx);
        if (!mine || prod.supplier_id !== mine.id) return bad(res, 'Ce produit ne vous appartient pas.', 403);
      }
      if (isDepot) {
        const mine = await getMyDepot(ctx);
        if (!mine || prod.created_by_depot_id !== mine.id) return bad(res, 'Cette référence ne vous appartient pas.', 403);
      }
      const upd = {};
      if (fields.brand) upd.brand = String(fields.brand).slice(0, 60);
      if (fields.capacity_kg) upd.capacity_kg = Number(fields.capacity_kg);
      if (fields.color) upd.color = String(fields.color).slice(0, 30).toLowerCase();
      if (fields.description !== undefined) upd.description = fields.description ? String(fields.description).slice(0, 500) : null;
      if (fields.image_url !== undefined) upd.image_url = fields.image_url || null;
      if (isAdmin && fields.supplier_id !== undefined) {
        if (fields.supplier_id === null || fields.supplier_id === '') {
          upd.supplier_id = null;
        } else {
          const supplierId = Number(fields.supplier_id);
          if (!Number.isInteger(supplierId) || supplierId <= 0) return bad(res, 'Fournisseur invalide.');
          const { data: supplier, error: supplierError } = await supabase.from('suppliers').select('id').eq('id', supplierId).maybeSingle();
          if (supplierError) throw supplierError;
          if (!supplier) return bad(res, 'Fournisseur introuvable.', 404);
          upd.supplier_id = supplierId;
        }
      }
      const { data, error } = await supabase.from('products').update(upd).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return bad(res, 'Identifiant requis.');
      const { data: prod } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
      if (!prod) return bad(res, 'Produit introuvable.', 404);
      if (isSupplier) {
        const mine = await getMySupplier(ctx);
        if (!mine || prod.supplier_id !== mine.id) return bad(res, 'Ce produit ne vous appartient pas.', 403);
      }
      if (isDepot) {
        const mine = await getMyDepot(ctx);
        if (!mine || prod.created_by_depot_id !== mine.id) return bad(res, 'Cette référence ne vous appartient pas.', 403);
      }
      const { data: offers } = await supabase.from('depot_products').select('id').eq('product_id', id).limit(1);
      if (offers && offers.length) return bad(res, 'Ce produit est référencé dans des dépôts et ne peut pas être supprimé.');
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('catalog:', err);
    return bad(res, err.message, 500);
  }
}
