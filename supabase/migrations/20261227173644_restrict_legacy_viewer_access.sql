-- The public viewer needs no table or storage access. Preserve all existing data.
do $$
declare
  t text;
  p record;
begin
  foreach t in array array[
    'users','snapchat_profiles','cached_stories','cached_highlights','user_favorites',
    'search_analytics','app_analytics','user_activity','health_checks','saved_snaps',
    'tracked_users','notification_log','push_subscriptions'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    for p in select policyname from pg_policies
      where schemaname = 'public' and tablename = t and (qual = 'true' or with_check = 'true')
    loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;

  foreach t in array array['get_dates_with_saved_snaps', 'get_saved_snaps_by_date'] loop
    if to_regprocedure('public.' || t || '(date,date)') is not null then
      execute format('revoke execute on function public.%I(date,date) from public, anon, authenticated', t);
    end if;
  end loop;

  if to_regnamespace('cron') is not null then
    perform cron.alter_job(jobid, active := false) from cron.job
      where jobname = 'check-new-stories-push' and active;
  end if;
end $$;

update storage.buckets set public = false where id = 'saved-snaps';
drop policy if exists "Public read access for saved-snaps" on storage.objects;
drop policy if exists "Allow anonymous upload to saved-snaps" on storage.objects;
drop policy if exists "Allow anonymous update to saved-snaps" on storage.objects;
drop policy if exists "Allow anonymous delete from saved-snaps" on storage.objects;
