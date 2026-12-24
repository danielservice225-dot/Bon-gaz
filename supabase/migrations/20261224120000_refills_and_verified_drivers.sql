-- BON GAZ: bottle refill requests and independently verified delivery drivers.
create table if not exists public.driver_verifications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  document_type text not null check (document_type in ('cni','passport','residence_permit')),
  document_number text not null check (length(trim(document_number)) between 4 and 80),
  document_path text not null,
  document_expires_on date not null,
  transport_type text not null check (transport_type in ('moto','tricycle','voiture','camionnette','camion')),
  vehicle_registration text not null check (length(trim(vehicle_registration)) between 3 and 30),
  vehicle_model text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists driver_verifications_document_unique on public.driver_verifications(document_type, lower(trim(document_number)));
create index if not exists driver_verifications_status_expiry_idx
  on public.driver_verifications(status, document_expires_on);

create table if not exists public.refill_requests (
  id bigserial primary key,
  ref text not null unique,
  client_id uuid not null references public.profiles(id),
  depot_id bigint not null references public.depots(id),
  cylinder_brand text,
  cylinder_color text not null,
  capacity_kg numeric(6,2) not null check (capacity_kg > 0 and capacity_kg <= 100),
  cylinder_photo_path text,
  notes text,
  status text not null default 'pending' check (status in ('pending','quoted','accepted','rejected','ready','driver_assigned','picked_up','delivered','collected','cancelled')),
  quoted_price numeric(12,2) check (quoted_price is null or quoted_price > 0),
  quoted_at timestamptz,
  accepted_at timestamptz,
  pickup_mode text check (pickup_mode in ('pickup','delivery')),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  assigned_driver_id uuid references public.profiles(id),
  pickup_code_hash text,
  delivery_code_hash text,
  pickup_code_issued_at timestamptz,
  delivery_code_issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists refill_requests_client_idx on public.refill_requests(client_id, created_at desc);
create index if not exists refill_requests_depot_idx on public.refill_requests(depot_id, status, created_at desc);
create index if not exists refill_requests_driver_idx on public.refill_requests(assigned_driver_id, status);
create unique index if not exists refill_one_active_driver_idx
  on public.refill_requests(assigned_driver_id)
  where assigned_driver_id is not null and status in ('driver_assigned','picked_up');

alter table public.driver_verifications enable row level security;
alter table public.refill_requests enable row level security;
drop policy if exists driver_verification_read_self on public.driver_verifications;
create policy driver_verification_read_self on public.driver_verifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists refill_read_participants on public.refill_requests;
create policy refill_read_participants on public.refill_requests
  for select to authenticated using (
    client_id = auth.uid() or assigned_driver_id = auth.uid() or
    exists (select 1 from public.depots d where d.id = depot_id and d.owner_id = auth.uid()) or
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- Private bucket: identity documents must never be exposed through public URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bon-gaz-private-documents', 'bon-gaz-private-documents', false, 4194304, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 4194304,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];
drop policy if exists driver_private_docs_read_own on storage.objects;
create policy driver_private_docs_read_own on storage.objects for select to authenticated
using (bucket_id = 'bon-gaz-private-documents' and (storage.foldername(name))[1] = auth.uid()::text);
