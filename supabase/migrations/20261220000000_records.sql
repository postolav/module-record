-- Module Record: past students' results, shared with everyone who plans.
-- The database enforces every rule here, because the website's code is public and can be bypassed.

create extension if not exists pg_cron;

-- Functions the API must not expose.
create schema if not exists private;
revoke all on schema private from public;

create table public.records (
  id uuid primary key default gen_random_uuid(),
  cohort text not null,
  host_code text not null check (host_code ~ '^[A-Z]{3,4}[0-9]{4}$'),
  -- A Trinity module code, or mobilityWindow when no single module was replaced.
  home_code text not null check (home_code ~ '^([A-Z]{3}[0-9]{5}|mobilityWindow)$'),
  outcome text not null check (outcome in ('counted', 'notCounted', 'pending')),
  -- Private from here on. user_id is emptied when the contributor's account expires.
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  policy_version text not null check (policy_version ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz not null default now(),
  -- "2025-26": the second year must follow the first.
  constraint cohort_format check (
    case when cohort ~ '^20\d{2}-\d{2}$' then right(cohort, 2)::int = (left(cohort, 4)::int + 1) % 100 else false end
  ),
  constraint one_record_per_course unique (user_id, host_code)
);

alter table public.records enable row level security;

-- Column by column: user_id, policy_version and created_at cannot be read through the API.
revoke all on public.records from anon, authenticated;
grant select (id, cohort, host_code, home_code, outcome) on public.records to anon, authenticated;
grant insert (cohort, host_code, home_code, outcome, policy_version) on public.records to authenticated;
grant delete on public.records to authenticated;

create policy "Everyone can read records" on public.records
  for select to anon, authenticated using (true);
create policy "People add records as themselves" on public.records
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "People delete their own records" on public.records
  for delete to authenticated using (user_id = (select auth.uid()));

-- At most 15 records each, so one person cannot flood the recommendations.
create function private.limit_records() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.records where user_id = new.user_id) >= 15 then
    raise exception 'record_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger limit_records before insert on public.records
  for each row execute function private.limit_records();

-- Tells a signed-in person which records are theirs, and nobody else's.
create function public.my_record_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.records where user_id = (select auth.uid());
$$;
revoke all on function public.my_record_ids() from public, anon;
grant execute on function public.my_record_ids() to authenticated;

-- Deletes the caller's records and account together.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.records where user_id = me;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Auth hook "Before User Created": only @tcd.ie addresses may sign up.
-- It does nothing until it is switched on in Authentication > Hooks.
create function public.only_tcd_emails(event jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  if lower(coalesce(event -> 'user' ->> 'email', '')) ~ '^[^@[:space:]]+@tcd\.ie$' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'only_tcd_emails'));
end $$;
revoke all on function public.only_tcd_emails(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.only_tcd_emails(jsonb) to supabase_auth_admin;

-- The time limits promised in the Privacy Policy. Change both together.
create function private.delete_expired() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Five years after the exchange year ends: 2025-26 goes on 1 September 2031.
  delete from public.records where make_date(left(cohort, 4)::int + 6, 9, 1) <= current_date;
  -- Twelve months since the last sign-in. Their records stay, without the link to them.
  delete from auth.users where last_sign_in_at < now() - interval '12 months';
  -- Addresses typed in but never confirmed.
  delete from auth.users where last_sign_in_at is null and created_at < now() - interval '7 days';
end $$;
revoke all on function private.delete_expired() from public;

select cron.schedule('delete-expired', '17 3 * * *', 'select private.delete_expired()');
