-- ============================================================================
-- The campaign tracker: the per-creator columns BCN keeps in the Creators
-- Mastersheet (one tab per campaign, one row per creator), as real fields
-- on each creator's place on a brief.
--
--   Sheet column                         Here
--   "Commercial for 1 video"             rate_per_video (whole rupees)
--   "No of vids"                         videos (null: the brief's videos_needed)
--   "Total Commercial"                   worked out: rate_per_video x videos
--   "TAT" ("5-7 days from receiving")    turnaround_days, used to set the
--                                        video due date when the product
--                                        is delivered
--   "Product 1/2", "MRP", "Size",        products: [{ name, mrp, size, link }]
--   "Total Product Cost"                 (the total is worked out)
--   "Invoice"                            invoice_link, invoice_received_at
--   "Remarks"                            note (BCN's own, one line)
--
-- Its own table, not more columns on brief_creators, because brands and
-- creators can read their own brief_creators rows (migrations 0008, 0009,
-- 0014) and none of this is theirs to see: what BCN pays a creator, product
-- costs, and BCN's notes. RLS is on with no policies and no grants, so only
-- the service role (the admin portal) reads or writes it.
--
-- Purely additive. Nothing reads it until the app is deployed, and the app
-- treats a missing table as "no tracker data yet".
-- ============================================================================

create table brief_creator_tracking (
  brief_id uuid not null,
  creator_id uuid not null,
  rate_per_video integer check (rate_per_video between 0 and 10000000),
  videos integer check (videos between 1 and 20),
  turnaround_days integer check (turnaround_days between 1 and 60),
  products jsonb not null default '[]'::jsonb
    check (jsonb_typeof(products) = 'array' and jsonb_array_length(products) <= 10),
  invoice_link text check (invoice_link is null or invoice_link ~* '^https?://'),
  invoice_received_at timestamptz,
  note text check (char_length(note) <= 500),
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (brief_id, creator_id),
  foreign key (brief_id, creator_id) references brief_creators (brief_id, creator_id) on delete cascade
);

alter table brief_creator_tracking enable row level security;
revoke all on brief_creator_tracking from anon, authenticated;

-- System health: add this migration to the checklist (same function as
-- 0047, one more key).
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
    'm0048', to_regclass('public.brief_creator_tracking') is not null,
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
