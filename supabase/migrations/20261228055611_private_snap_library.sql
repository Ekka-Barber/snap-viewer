-- Configure the owner in the project's SQL editor, outside source control.
create table public.snap_library_owners (
  email text primary key check (email = lower(email))
);
alter table public.snap_library_owners enable row level security;
revoke all on public.snap_library_owners from public, anon, authenticated;
grant select on public.snap_library_owners to authenticated;

create policy "Read own Google library access" on public.snap_library_owners
  for select to authenticated using (
    email = (select lower(auth.jwt() ->> 'email'))
    and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('snap-library', 'snap-library', false, 52428800,
        array['image/jpeg','image/png','image/webp','video/mp4']);

create policy "Read own private snaps" on storage.objects
  for select to authenticated using (
    bucket_id = 'snap-library'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and (select exists (select 1 from public.snap_library_owners))
  );

create policy "Save own private snaps" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'snap-library'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and name ~ '^[a-f0-9-]{36}/[a-z0-9][a-z0-9._-]{0,29}\.[a-zA-Z0-9_-][a-zA-Z0-9_-]{0,255}\.(jpg|png|webp|mp4)$'
    and (select exists (select 1 from public.snap_library_owners))
  );
