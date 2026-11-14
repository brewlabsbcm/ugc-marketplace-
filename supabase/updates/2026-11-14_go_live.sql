-- ============================================================================
-- Go-live database update (14 November 2026): migrations 0053 to 0056 in one.
--
-- Run once on the live database, BEFORE (or right after) the new code
-- deploys. The new code also works without it, falling back where a table
-- is missing; this switches the new features on and makes pages faster.
--
-- How: Supabase dashboard -> the live project -> SQL Editor -> New query ->
-- paste this whole file -> Run. One transaction: if anything fails, nothing
-- changes. Every part is safe to run again.
--
--   0053  editable lists, creator <-> BCN messages, creators who left
--   0054  indexes for the lookups every page makes
--   0055  verified Instagram table (stays empty until the Instagram app is set up)
--   0056  access rules check the signed-in user once per query (same rules, faster)
--
-- Generated from supabase/migrations/0053..0056; those files are the source.
-- ============================================================================

begin;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0053_platform_overhaul.sql

-- ============================================================================
-- 0053: platform overhaul (2026-11-13). Additive only: nothing is dropped or
-- renamed, so the site keeps working before and after it runs, and the code
-- that uses it falls back until it has.
--
--   option_items       Languages and equipment, editable in Admin, Settings,
--                      Lists (categories and content styles already are).
--   creator_messages   A thread between BCN and a creator on each campaign.
--                      Separate from brief_messages, which the brand reads.
--   creators.left_at   When a creator closed their own account. They keep
--                      status 'rejected' (no login, no writes) and this tells
--                      admin they left rather than were turned down.
--
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Option lists
-- ---------------------------------------------------------------------------
create table if not exists option_items (
  id uuid primary key default gen_random_uuid(),
  list text not null check (list in ('language', 'equipment')),
  value text not null check (length(trim(value)) between 1 and 60),
  label text not null check (length(trim(label)) between 1 and 80),
  rtl boolean not null default false,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (list, value)
);

alter table option_items enable row level security;

drop policy if exists "option items are world readable" on option_items;
create policy "option items are world readable"
  on option_items for select
  using (true);

-- Writes: the service role only (admin is not a Supabase login).

insert into option_items (list, value, label, rtl, sort_order) values
  ('language', 'hindi', 'हिंदी', false, 10),
  ('language', 'english', 'English', false, 20),
  ('language', 'tamil', 'தமிழ்', false, 30),
  ('language', 'telugu', 'తెలుగు', false, 40),
  ('language', 'marathi', 'मराठी', false, 50),
  ('language', 'bengali', 'বাংলা', false, 60),
  ('language', 'gujarati', 'ગુજરાતી', false, 70),
  ('language', 'malayalam', 'മലയാളം', false, 80),
  ('language', 'punjabi', 'ਪੰਜਾਬੀ', false, 90),
  ('language', 'kannada', 'ಕನ್ನಡ', false, 100),
  ('language', 'urdu', 'اردو', true, 110),
  ('language', 'konkani', 'कोंकणी', false, 120),
  ('language', 'odia', 'ଓଡ଼ିଆ', false, 130),
  ('language', 'assamese', 'অসমীয়া', false, 140),
  ('equipment', 'smartphone_high_fps', 'Smartphone (high frame rate)', false, 10),
  ('equipment', 'lapel_mic', 'Lapel or wireless microphone', false, 20),
  ('equipment', 'ring_light', 'Ring light or softbox', false, 30),
  ('equipment', 'camera_setup', 'Mirrorless or DSLR camera', false, 40)
on conflict (list, value) do nothing;

-- ---------------------------------------------------------------------------
-- Creator <-> BCN messages, per campaign
-- ---------------------------------------------------------------------------
create table if not exists creator_messages (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  author text not null check (author in ('bcn', 'creator')),
  author_email text,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  -- When BCN read a creator's message (null: unread, shown in Inbox).
  read_at timestamptz
);

create index if not exists creator_messages_thread_idx on creator_messages (brief_id, creator_id, created_at);
create index if not exists creator_messages_unread_idx on creator_messages (created_at) where author = 'creator' and read_at is null;

alter table creator_messages enable row level security;

drop policy if exists "creator reads own messages" on creator_messages;
create policy "creator reads own messages"
  on creator_messages for select
  using (
    exists (select 1 from creators c where c.id = creator_messages.creator_id and c.auth_user_id = auth.uid())
  );

-- A creator writes only as themselves, only while approved, and only on a
-- campaign they are on.
drop policy if exists "creator writes on own campaign threads" on creator_messages;
create policy "creator writes on own campaign threads"
  on creator_messages for insert
  with check (
    author = 'creator'
    and read_at is null
    and exists (
      select 1
      from creators c
      join brief_creators bc on bc.creator_id = c.id
      where c.id = creator_messages.creator_id
        and c.auth_user_id = auth.uid()
        and c.status = 'approved'
        and bc.brief_id = creator_messages.brief_id
    )
  );

-- ---------------------------------------------------------------------------
-- Creators who left
-- ---------------------------------------------------------------------------
alter table creators add column if not exists left_at timestamptz;

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0054_indexes.sql

-- ============================================================================
-- 0054: indexes for the lookups every page makes (2026-11-13 review).
-- Additive and safe to run more than once. Without these, each of these
-- reads scans the whole table, which is fine at today's size and slow at
-- thousands of rows. The row-level security policies use most of them too:
-- "brand reads own ..." joins brands on auth_user_id for every row checked.
-- ============================================================================

-- Who is signed in: every brand page and every brand RLS check.
create index if not exists brands_auth_user_idx on brands (auth_user_id);

-- One email, one role (lib/emailUse.ts) and the forgot-password lookup.
create index if not exists brands_contact_email_idx on brands (lower(contact_email));
create index if not exists creators_email_idx on creators (lower(email));

-- A brand's briefs; briefs waiting for BCN.
create index if not exists briefs_brand_idx on briefs (brand_id, created_at desc);
create index if not exists briefs_review_idx on briefs (review_status) where review_status in ('pending', 'draft');

-- A creator's campaigns (the primary key starts with brief_id, so lookups
-- by creator scan without this).
create index if not exists brief_creators_creator_idx on brief_creators (creator_id);

-- Videos and scripts by campaign and creator, and the review queues.
create index if not exists deliverables_brief_creator_idx on deliverables (brief_id, creator_id);
create index if not exists deliverables_waiting_idx on deliverables (status) where status in ('pending_admin', 'pending_brand');

-- Brand sign-offs by brief, and those still waiting.
create index if not exists brief_approvals_brief_idx on brief_approvals (brief_id, created_at desc);
create index if not exists brief_approvals_pending_idx on brief_approvals (created_at) where status = 'pending';

-- Filtering creators by category in admin and matching briefs to creators.
create index if not exists creator_categories_category_idx on creator_categories (category_id);

-- A creator's history in admin.
create index if not exists brief_events_creator_idx on brief_events (creator_id, created_at desc) where creator_id is not null;
create index if not exists email_log_creator_idx on email_log (creator_id, created_at desc) where creator_id is not null;

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0055_creator_instagram.sql

-- ============================================================================
-- 0055: verified Instagram (2026-11-13).
--
-- A creator connects their Instagram (Instagram API with Instagram Login):
-- that proves they own the account, and gives their followers, reach,
-- views, engagement and audience (age, gender, cities, countries). Stored
-- here, refreshed weekly (app/api/cron/instagram).
--
-- One row per creator. On the application the creator doesn't exist yet,
-- so the row is held by `claim_token` (a random value in a signed cookie)
-- until the application is sent, then linked to the new creator.
--
-- No policies: only the server (service role) reads and writes this table.
-- Admin and brand screens get the numbers through the server; the access
-- token never leaves it. Additive and safe to run more than once.
-- ============================================================================

create table if not exists creator_instagram (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid unique references creators (id) on delete cascade,
  claim_token text unique,
  ig_user_id text not null,
  -- The app-scoped ID; Meta's disconnect and deletion requests may use it.
  ig_app_user_id text,
  username text not null,
  account_type text,
  name text,
  profile_picture_url text,
  biography text,
  followers_count integer,
  follows_count integer,
  media_count integer,
  -- Last 28 days, from account insights.
  reach_28d integer,
  views_28d integer,
  accounts_engaged_28d integer,
  interactions_28d integer,
  -- From the latest posts.
  avg_likes numeric,
  avg_comments numeric,
  engagement_rate numeric,
  -- { age: {"18-24": 0.41, ...}, gender: {...}, city: {...}, country: {...} }, shares 0 to 1.
  demographics jsonb not null default '{}'::jsonb,
  access_token_enc text,
  token_expires_at timestamptz,
  connected_at timestamptz not null default now(),
  refreshed_at timestamptz not null default now(),
  refresh_error text
);

alter table creator_instagram add column if not exists ig_app_user_id text;

create index if not exists creator_instagram_app_user_idx on creator_instagram (ig_app_user_id);
create index if not exists creator_instagram_ig_user_idx on creator_instagram (ig_user_id);
create index if not exists creator_instagram_refresh_idx on creator_instagram (refreshed_at) where creator_id is not null;

alter table creator_instagram enable row level security;
-- Deliberately no policies.

-- Unclaimed rows from abandoned applications are cleared after a week by
-- the refresh job.

-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0056_rls_auth_uid_once.sql

-- ============================================================================
-- 0056: row-level security checks the signed-in user once per query
-- (2026-11-13 review).
--
-- 74 policies call auth.uid() directly. Postgres then calls it once for
-- every row it checks. Wrapped as (select auth.uid()), it's called once per
-- query and reused: the same rule, the same security, much faster on big
-- tables. This is Supabase's own advice (the "auth_rls_initplan" lint).
--
-- Rather than rewrite 74 policies by hand (and risk changing one), this
-- rewrites whatever is live: every public policy whose rule mentions
-- auth.uid() not already wrapped gets the wrapped form, nothing else in the
-- rule changes. Safe to run more than once (already-wrapped rules are
-- skipped). Runs in one transaction: if any policy fails, none change.
-- ============================================================================

do $$
declare
  p record;
  new_qual text;
  new_check text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    new_qual := case
      when p.qual is null then null
      else regexp_replace(p.qual, '(?<!SELECT )auth\.uid\(\)', '( SELECT auth.uid() AS uid)', 'g')
    end;
    new_check := case
      when p.with_check is null then null
      else regexp_replace(p.with_check, '(?<!SELECT )auth\.uid\(\)', '( SELECT auth.uid() AS uid)', 'g')
    end;

    if new_qual is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, new_qual);
    end if;
    if new_check is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, new_check);
    end if;
  end loop;
end
$$;

-- Check: this should return no rows afterwards.
-- select tablename, policyname from pg_policies
-- where schemaname = 'public'
--   and (qual ~ '(?<!SELECT )auth\.uid\(\)' or with_check ~ '(?<!SELECT )auth\.uid\(\)');

commit;

-- ----------------------------------------------------------------------------
-- Checks (run after; each should return what's described):
--
-- 1. The new tables exist (3 rows: creator_instagram, creator_messages, option_items):
--    select table_name from information_schema.tables
--    where table_schema = 'public' and table_name in ('option_items', 'creator_messages', 'creator_instagram');
--
-- 2. Every access rule checks the user once per query (no rows):
--    select tablename, policyname from pg_policies
--    where schemaname = 'public'
--      and (qual ~ '(?<!SELECT )auth\.uid\(\)' or with_check ~ '(?<!SELECT )auth\.uid\(\)');
-- ----------------------------------------------------------------------------
