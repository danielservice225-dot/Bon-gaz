import supabase, { cors, getAuth, getMySupplier, bad } from './helpers.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      let q = supabase.from('products').select('*').order('brand').order('capacity_kg');
      const { brand, capacity, color, q: search, mine } = req.query;
      if (mine === '1') {
        const ctx = await getAuth(req);
        if (!ctx) return bad(res, 'Authentification requise.', 401);
        if (ctx.profile.role !== 'fournisseur') return bad(res, 'Vue réservée aux fournisseurs.', 403);
        const supplier = await getMySupplier(ctx);
        if (!supplier) return bad(res, 'Aucune entreprise fournisseur associée à votre compte.', 403);
        q = q.eq('supplier_id', supplier.id);
      } else {
        const ctx = await getAuth(req);
        if (ctx?.profile?.role !== 'admin') {
          const { data: verifiedSuppliers, error: supplierError } = await supabase
            .from('suppliers').select('id').eq('is_verified', true);
          if (supplierError) throw supplierError;
          const ids = (verifiedSuppliers || []).map((supplier) => supplier.id);
          q = ids.length
            ? q.or(`supplier_id.is.null,supplier_id.in.(${ids.join(',')})`)
            : q.is('supplier_id', null);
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

    // ----- Écritures : fournisseur ou admin -----
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    const isSupplier = ctx.profile.role === 'fournisseur';
    const isAdmin = ctx.profile.role === 'admin';
    if (!isSupplier && !isAdmin) return bad(res, 'Réservé aux fournisseurs.', 403);

    if (req.method === 'POST') {
      const { brand, capacity_kg, color, description, image_url } = req.body || {};
      if (!brand || !capacity_kg || !color) return bad(res, 'Marque, capacité et couleur sont obligatoires.');
      if (Number(capacity_kg) <= 0 || Number(capacity_kg) > 100) return bad(res, 'Capacité invalide (kg).');
      let supplier_id = null;
      if (isSupplier) {
        const mine = await getMySupplier(ctx);
        if (!mine) return bad(res, "Aucune entreprise fournisseur associée à votre compte.", 403);
        supplier_id = mine.id;
      } else if (req.body?.supplier_id != null && req.body.supplier_id !== '') {
        supplier_id = Number(req.body.supplier_id);
        if (!Number.isInteger(supplier_id) || supplier_id <= 0) return bad(res, 'Fournisseur invalide.');
        const { data: supplier, error: supplierError } = await supabase.from('suppliers').select('id').eq('id', supplier_id).maybeSingle();
        if (supplierError) throw supplierError;
        if (!supplier) return bad(res, 'Fournisseur introuvable.', 404);
      }
      const { data, error } = await supabase
        .from('products')
        .insert({
          brand: String(brand).slice(0, 60),
          capacity_kg: Number(capacity_kg),
          color: String(color).slice(0, 30).toLowerCase(),
          description: description ? String(description).slice(0, 500) : null,
          image_url: image_url || null,
          supplier_id,
          is_demo: false,
        })
        .select()
        .single();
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
