drop policy "Read own Google library access" on public.snap_library_owners;
create policy "Read own email library access" on public.snap_library_owners
  for select to authenticated using (
    email = (select lower(auth.jwt() ->> 'email'))
    and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'email'
  );
