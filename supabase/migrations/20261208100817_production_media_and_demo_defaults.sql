-- Production media storage for BON GAZ.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bongaz-media', 'bongaz-media', true, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Financial records are real by default.
alter table public.transactions alter column is_demo set default false;
