-- Customer photo moderation and immutable activity audit trail.
-- Photos use a dedicated PRIVATE bucket; the existing public media bucket is untouched.
create table if not exists public.client_photo_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  photo_kind text not null default 'product' check (photo_kind in ('product','bottle','other')),
  description text,
  related_product_id bigint references public.products(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','flagged')),
  moderation_note text,
  moderated_by uuid references auth.users(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists client_photo_submissions_created_at_idx on public.client_photo_submissions(created_at desc);
create index if not exists client_photo_submissions_status_idx on public.client_photo_submissions(status, created_at desc);
alter table public.client_photo_submissions enable row level security;
drop policy if exists client_photos_owner_insert on public.client_photo_submissions;
create policy client_photos_owner_insert on public.client_photo_submissions for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending' and moderated_by is null and moderated_at is null);
drop policy if exists client_photos_owner_read on public.client_photo_submissions;
create policy client_photos_owner_read on public.client_photo_submissions for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists client_photos_admin_read on public.client_photo_submissions;
create policy client_photos_admin_read on public.client_photo_submissions for select to authenticated
using ((select public.bon_gaz_is_admin()));
drop policy if exists client_photos_admin_update on public.client_photo_submissions;
create policy client_photos_admin_update on public.client_photo_submissions for update to authenticated
using ((select public.bon_gaz_is_admin()))
with check ((select public.bon_gaz_is_admin()));

create table if not exists public.activity_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text,
  action text not null,
  entity_table text not null,
  entity_id text,
  changed_fields text[] not null default '{}',
  request_ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists activity_audit_log_created_at_idx on public.activity_audit_log(created_at desc);
create index if not exists activity_audit_log_actor_idx on public.activity_audit_log(actor_id, created_at desc);
create index if not exists activity_audit_log_entity_idx on public.activity_audit_log(entity_table, entity_id, created_at desc);
alter table public.activity_audit_log enable row level security;
drop policy if exists activity_audit_admin_read on public.activity_audit_log;
create policy activity_audit_admin_read on public.activity_audit_log for select to authenticated
using ((select public.bon_gaz_is_admin()));

create or replace function public.bon_gaz_audit_row_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_old jsonb;
  v_new jsonb;
  v_id text;
  v_fields text[] := '{}';
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_id := coalesce(v_new->>'id', v_new->>'ref');
    v_fields := array(select key from jsonb_each(v_new) where key not in ('created_at','updated_at'));
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old); v_new := to_jsonb(new);
    v_id := coalesce(v_new->>'id', v_new->>'ref', v_old->>'id', v_old->>'ref');
    select coalesce(array_agg(n.key order by n.key), '{}') into v_fields
    from jsonb_each(v_new) n
    where n.value is distinct from v_old->n.key and n.key not in ('updated_at','last_seen_at');
  else
    v_old := to_jsonb(old);
    v_id := coalesce(v_old->>'id', v_old->>'ref');
    v_fields := array(select key from jsonb_each(v_old) where key not in ('created_at','updated_at'));
  end if;
  insert into public.activity_audit_log(actor_id, actor_role, action, entity_table, entity_id, changed_fields)
  values (v_actor, (select p.role from public.profiles p where p.id = v_actor), lower(tg_op), tg_table_name, v_id, coalesce(v_fields, '{}'));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.bon_gaz_audit_row_change() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','depots','suppliers','products','depot_products','orders','order_items','transactions','deliveries','complaints','supplies','trucks','gps_points'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists bon_gaz_audit_change on public.%I', t);
      execute format('create trigger bon_gaz_audit_change after insert or update or delete on public.%I for each row execute function public.bon_gaz_audit_row_change()', t);
    end if;
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bon-gaz-client-photos', 'bon-gaz-client-photos', false, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 4194304, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists bon_gaz_client_photo_upload on storage.objects;
create policy bon_gaz_client_photo_upload on storage.objects for insert to authenticated
with check (bucket_id = 'bon-gaz-client-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists bon_gaz_client_photo_owner_read on storage.objects;
create policy bon_gaz_client_photo_owner_read on storage.objects for select to authenticated
using (bucket_id = 'bon-gaz-client-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists bon_gaz_client_photo_admin_read on storage.objects;
create policy bon_gaz_client_photo_admin_read on storage.objects for select to authenticated
using (bucket_id = 'bon-gaz-client-photos' and (select public.bon_gaz_is_admin()));
