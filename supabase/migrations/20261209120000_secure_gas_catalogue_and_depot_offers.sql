create unique index if not exists products_supplier_reference_unique
  on public.products (
    coalesce(supplier_id, 0),
    lower(trim(brand)),
    capacity_kg,
    lower(trim(color))
  );

create unique index if not exists depot_products_depot_product_unique
  on public.depot_products (depot_id, product_id);

alter table public.depot_products
  drop constraint if exists depot_products_price_positive;
alter table public.depot_products
  add constraint depot_products_price_positive check (price > 0);

create index if not exists products_supplier_id_idx
  on public.products (supplier_id);
create index if not exists depot_products_product_id_idx
  on public.depot_products (product_id);
create index if not exists depot_products_depot_stock_idx
  on public.depot_products (depot_id, stock);
