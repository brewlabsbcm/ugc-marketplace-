-- ============================================================================
-- Brand comments on videos (16 Nov 2026).
--
-- A brand now sees a creator's video the moment it is submitted and can leave
-- comments on it. BCN's approval is the only gate: the brand no longer
-- approves videos, so nothing about the invoice rules changes (they already
-- wait on `deliverables.status = 'approved'`).
--
-- Comments are read and written only through the server (service role, after
-- checking the brand owns the brief), like the rest of the brand portal's
-- BCN-only data, so there are no user policies at all: row level security is
-- on and nothing is granted to anon or authenticated.
--
-- Additive and safe to run twice. Nothing existing is changed.
-- ============================================================================

begin;

create table if not exists video_comments (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references deliverables (id) on delete cascade,
  brief_id uuid not null references briefs (id) on delete cascade,
  author text not null check (author in ('brand', 'bcn')),
  author_name text not null check (length(btrim(author_name)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists video_comments_deliverable_idx on video_comments (deliverable_id, created_at);
create index if not exists video_comments_brief_idx on video_comments (brief_id, created_at desc);

alter table video_comments enable row level security;
revoke all on video_comments from anon, authenticated;

commit;

-- Check after (read only):
-- select count(*) from video_comments;   -- 0
