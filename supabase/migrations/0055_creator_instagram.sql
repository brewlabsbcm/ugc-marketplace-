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
