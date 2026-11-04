-- ============================================================================
-- 0047: admin team logins with roles, and the system health log.
--
-- Staff: the two built-in admins (env vars, lib/admin/credentials.ts) stay
-- owners. Owners add everyone else here: other owners (web dev team, CEOs)
-- with full access, and the internal team, who can't see creators' payment
-- details, System health or the team list. A person sets their own password
-- from an emailed link; password_hash stays null until then. Deactivating
-- someone ends their access on their next request.
--
-- Health: every server error, browser crash report and failed email lands
-- in system_events, grouped by fingerprint so one repeating problem is one
-- row with a count. Owners see and resolve them in Settings → Health.
--
-- Both tables: RLS on, no policies, so only the server (service role) can
-- read or write them.
-- ============================================================================

create table staff_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email)) and email like '%@%'),
  name text not null check (length(trim(name)) between 2 and 80),
  role text not null check (role in ('owner', 'team')),
  password_hash text,
  active boolean not null default true,
  invited_by text,
  created_at timestamptz not null default now(),
  password_set_at timestamptz,
  last_sign_in_at timestamptz
);

alter table staff_accounts enable row level security;

create table system_events (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('error', 'warning')),
  source text not null check (length(source) <= 60),
  message text not null check (length(message) <= 1000),
  details jsonb not null default '{}',
  fingerprint text not null,
  count integer not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);

create unique index system_events_open_fingerprint on system_events (fingerprint) where resolved_at is null;
create index system_events_recent on system_events (last_seen_at desc);

alter table system_events enable row level security;

-- One call per occurrence: a new open problem, or one more on the open row
-- with the same fingerprint.
create or replace function public.record_system_event(
  p_level text, p_source text, p_message text, p_details jsonb, p_fingerprint text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into system_events (level, source, message, details, fingerprint)
  values (p_level, left(p_source, 60), left(p_message, 1000), coalesce(p_details, '{}'), p_fingerprint)
  on conflict (fingerprint) where resolved_at is null
  do update set count = system_events.count + 1, last_seen_at = now(), details = excluded.details;
end;
$$;

revoke all on function public.record_system_event(text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_system_event(text, text, text, jsonb, text) to service_role;

-- Schema checks for the health page: whether each recent migration is in
-- place, and that the security fixes hold. Read-only.
create or replace function public.system_health_checks()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'm0041', to_regclass('public.brief_pricing') is not null,
    'm0042', to_regclass('public.brief_messages') is not null,
    'm0043', to_regclass('public.brief_reference_files') is not null,
    'm0044', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'creators' and column_name = 'source'),
    'm0045', exists (select 1 from pg_trigger where tgname = 'creators_guard_insert'),
    'm0046', to_regclass('public.rate_limit_hits') is not null,
    'm0047', true,
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
