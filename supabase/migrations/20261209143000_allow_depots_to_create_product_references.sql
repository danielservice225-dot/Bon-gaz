alter table public.products
  add column if not exists created_by_depot_id bigint
  references public.depots(id) on delete restrict;

drop index if exists public.products_supplier_reference_unique;
create unique index products_supplier_reference_unique
  on public.products (
    coalesce(supplier_id, 0),
    coalesce(created_by_depot_id, 0),
    lower(trim(brand)),
    capacity_kg,
    lower(trim(color))
  );

create index if not exists products_created_by_depot_id_idx
  on public.products (created_by_depot_id);
