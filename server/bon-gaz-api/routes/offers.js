import supabase, { cors, getAuth, getMyDepot, bad, makeRef } from './helpers.js';

// Recherche d'offres : jointure depot_products + products + depots.
export default async function handler(req, res) {
  if (cors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const { brand, capacity, color, city, q, max_price, delivery, in_stock, depot_id, product_id, popular } = req.query;

      const [offersRes, productsRes, depotsRes, suppliersRes] = await Promise.all([
        supabase.from('depot_products').select('*').limit(2000),
        supabase.from('products').select('*').limit(500),
        supabase.from('depots').select('id, name, city, commune, quartier, address, phone, lat, lng, location_source, location_accuracy_m, location_captured_at, opening_hours, photo_url, description, rating, rating_count, is_verified, is_demo, created_at').eq('is_verified', true).limit(500),
        supabase.from('suppliers').select('id').eq('is_verified', true).limit(500),
      ]);
      if (offersRes.error) throw offersRes.error;
      if (productsRes.error) throw productsRes.error;
      if (depotsRes.error) throw depotsRes.error;
      if (suppliersRes.error) throw suppliersRes.error;

      const verifiedSupplierIds = new Set((suppliersRes.data || []).map((supplier) => supplier.id));
      const verifiedDepotIds = new Set((depotsRes.data || []).map((depot) => depot.id));
      const visibleProducts = (productsRes.data || []).filter(
        (product) =>
          (product.supplier_id == null && product.created_by_depot_id == null) ||
          verifiedSupplierIds.has(product.supplier_id) ||
          verifiedDepotIds.has(product.created_by_depot_id),
      );
      const products = Object.fromEntries(visibleProducts.map((p) => [p.id, p]));
      const depots = Object.fromEntries((depotsRes.data || []).map((d) => [d.id, d]));

      let rows = (offersRes.data || [])
        .map((o) => ({ ...o, product: products[o.product_id] || null, depot: depots[o.depot_id] || null }))
        .filter((o) => o.product && o.depot);

      if (depot_id) rows = rows.filter((o) => o.depot_id === Number(depot_id));
      if (product_id) rows = rows.filter((o) => o.product_id === Number(product_id));
      if (brand) rows = rows.filter((o) => o.product.brand === brand);
      if (capacity) rows = rows.filter((o) => Number(o.product.capacity_kg) === Number(capacity));
      if (color) rows = rows.filter((o) => o.product.color.toLowerCase().includes(String(color).toLowerCase()));
      if (city) rows = rows.filter((o) => o.depot.city === city);
      if (max_price) rows = rows.filter((o) => o.price <= Number(max_price));
      if (delivery === '1') rows = rows.filter((o) => o.delivery_available);
      if (in_stock === '1') rows = rows.filter((o) => o.stock > 0);
      if (q) {
        const s = String(q).toLowerCase();
        rows = rows.filter(
          (o) =>
            o.product.brand.toLowerCase().includes(s) ||
            o.product.color.toLowerCase().includes(s) ||
            String(o.product.capacity_kg).includes(s) ||
            o.depot.name.toLowerCase().includes(s) ||
            (o.depot.quartier || '').toLowerCase().includes(s) ||
            (o.depot.commune || '').toLowerCase().includes(s)
        );
      }
      if (popular === '1') {
        rows.sort((a, b) => a.price - b.price);
      } else {
        rows.sort((a, b) => a.price - b.price);
      }

      const meta = {
        brands: [...new Set(visibleProducts.map((p) => p.brand))].sort(),
        capacities: [...new Set(visibleProducts.map((p) => p.capacity_kg))].sort((a, b) => a - b),
        colors: [...new Set(visibleProducts.map((p) => p.color))].sort(),
        cities: [...new Set((depotsRes.data || []).map((d) => d.city))].sort(),
        communes: [...new Set((depotsRes.data || []).map((d) => d.commune).filter(Boolean))].sort(),
      };

      return res.status(200).json({ offers: rows.slice(0, 150), meta });
    }

    // ----- Écritures : dépôt -----
    const ctx = await getAuth(req);
    if (!ctx) return bad(res, 'Authentification requise.', 401);
    if (ctx.profile.role !== 'depot' && ctx.profile.role !== 'admin') return bad(res, 'Réservé aux dépôts.', 403);
    const mine = await getMyDepot(ctx);
    if (!mine) return bad(res, 'Aucun dépôt associé à votre compte.', 403);

    if (req.method === 'POST') {
      const { product_id, price, stock, delivery_available } = req.body || {};
      if (!product_id) return bad(res, 'Produit requis.');
      if (!Number.isFinite(Number(price)) || Number(price) < 100 || Number(price) > 1000000) return bad(res, 'Prix invalide (100 à 1 000 000 FCFA).');
      if (!Number.isInteger(Number(stock)) || Number(stock) < 0 || Number(stock) > 10000) return bad(res, 'Stock invalide.');
      const { data: prod } = await supabase.from('products').select('id, supplier_id, created_by_depot_id').eq('id', product_id).maybeSingle();
      if (!prod) return bad(res, 'Produit introuvable.', 404);
      if (ctx.profile.role !== 'admin') {
        const [{ data: supplier }, { data: sourceDepot }] = await Promise.all([
          prod.supplier_id == null ? Promise.resolve({ data: null }) : supabase.from('suppliers').select('id,is_verified').eq('id', prod.supplier_id).maybeSingle(),
          prod.created_by_depot_id == null ? Promise.resolve({ data: null }) : supabase.from('depots').select('id,is_verified').eq('id', prod.created_by_depot_id).maybeSingle(),
        ]);
        const isPublicReference = prod.supplier_id == null && prod.created_by_depot_id == null;
        const isVerifiedReference = !!supplier?.is_verified || !!sourceDepot?.is_verified;
        const isOwnReference = prod.created_by_depot_id === mine.id;
        if (!isPublicReference && !isVerifiedReference && !isOwnReference) return bad(res, 'Cette référence n’est pas encore autorisée pour votre dépôt.', 403);
      }
      const { data: dup } = await supabase
        .from('depot_products').select('id').eq('depot_id', mine.id).eq('product_id', product_id).maybeSingle();
      if (dup) return bad(res, 'Ce produit est déjà référencé dans votre dépôt.');
      const { data, error } = await supabase
        .from('depot_products')
        .insert({
          depot_id: mine.id,
          product_id: Number(product_id),
          price: Math.round(Number(price)),
          stock: Number(stock),
          delivery_available: !!delivery_available,
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, price, stock, delivery_available } = req.body || {};
      if (!id) return bad(res, 'Identifiant requis.');
      const { data: offer } = await supabase.from('depot_products').select('*').eq('id', id).maybeSingle();
      if (!offer) return bad(res, 'Offre introuvable.', 404);
      if (offer.depot_id !== mine.id && ctx.profile.role !== 'admin') return bad(res, 'Cette offre ne vous appartient pas.', 403);
      const upd = { updated_at: new Date().toISOString() };
      if (price !== undefined) {
        if (!Number.isFinite(Number(price)) || Number(price) < 100 || Number(price) > 1000000) return bad(res, 'Prix invalide.');
        upd.price = Math.round(Number(price));
      }
      if (stock !== undefined) {
        if (!Number.isInteger(Number(stock)) || Number(stock) < 0 || Number(stock) > 10000) return bad(res, 'Stock invalide.');
        upd.stock = Number(stock);
      }
      if (delivery_available !== undefined) upd.delivery_available = !!delivery_available;
      const { data, error } = await supabase.from('depot_products').update(upd).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return bad(res, 'Identifiant requis.');
      const { data: offer } = await supabase.from('depot_products').select('*').eq('id', id).maybeSingle();
      if (!offer) return bad(res, 'Offre introuvable.', 404);
      if (offer.depot_id !== mine.id && ctx.profile.role !== 'admin') return bad(res, 'Cette offre ne vous appartient pas.', 403);
      const { error } = await supabase.from('depot_products').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return bad(res, 'Méthode non autorisée.', 405);
  } catch (err) {
    console.error('offers:', err);
    return bad(res, err.message, 500);
  }
}
