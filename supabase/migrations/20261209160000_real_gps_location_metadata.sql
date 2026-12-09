alter table public.depots
  alter column lat drop not null,
  alter column lng drop not null,
  add column if not exists location_source text,
  add column if not exists location_accuracy_m double precision,
  add column if not exists location_captured_at timestamptz;

alter table public.suppliers
  add column if not exists location_source text,
  add column if not exists location_accuracy_m double precision,
  add column if not exists location_captured_at timestamptz;

alter table public.orders
  add column if not exists dest_accuracy_m double precision,
  add column if not exists dest_location_source text,
  add column if not exists dest_location_captured_at timestamptz;

update public.depots
set lat = null, lng = null, location_source = 'unknown',
    location_accuracy_m = null, location_captured_at = null
where lat = 0 and lng = 0;

alter table public.depots
  add constraint depots_gps_pair_check
  check ((lat is null and lng is null) or
         (lat between -90 and 90 and lng between -180 and 180 and not (lat = 0 and lng = 0)));

alter table public.suppliers
  add constraint suppliers_gps_pair_check
  check ((lat is null and lng is null) or
         (lat between -90 and 90 and lng between -180 and 180 and not (lat = 0 and lng = 0)));

alter table public.orders
  add constraint orders_dest_gps_pair_check
  check ((dest_lat is null and dest_lng is null) or
         (dest_lat between -90 and 90 and dest_lng between -180 and 180 and not (dest_lat = 0 and dest_lng = 0)));
