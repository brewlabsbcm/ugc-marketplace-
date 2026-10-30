-- ============================================================================
-- What BCN needs to run many briefs at once (DECISIONS.md, 2026-10-30
-- "Admin operations"). All additive; safe on live data. Until it's applied
-- the app keeps working: every read of these falls back to "nothing yet",
-- and the writes that need them say to apply this migration.
--
--   brief_messages       a thread between BCN and the brand on a brief
--   brief_creators.video_due_date
--                        when each creator's video is due
--   briefs.owner_email   which admin runs the brief
--   brief_events         the brief's timeline: activity and internal notes
--   email_log            every email the platform sends
--   leads                enquiries from the landing page's contact form
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Messages between BCN and the brand on one brief. The brand reads and
-- writes its own briefs' threads under its own session; BCN uses the
-- service role.
-- ---------------------------------------------------------------------------
create table brief_messages (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  author text not null check (author in ('bcn', 'brand')),
  author_email text,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index brief_messages_brief_idx on brief_messages (brief_id, created_at);

alter table brief_messages enable row level security;

create policy "brand reads own brief messages"
  on brief_messages for select
  using (
    exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_messages.brief_id and br.auth_user_id = auth.uid()
    )
  );

create policy "brand writes on own brief threads"
  on brief_messages for insert
  with check (
    author = 'brand'
    and exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_messages.brief_id and br.auth_user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Each creator's video due date on a brief. Defaults from the brief's
-- deadline when they're added; BCN can change it per creator.
-- ---------------------------------------------------------------------------
alter table brief_creators add column video_due_date date;

-- ---------------------------------------------------------------------------
-- Which admin runs a brief. A brand can't change it (added to the brand
-- edit guard's protected columns below).
-- ---------------------------------------------------------------------------
alter table briefs add column owner_email text;

create or replace function public.guard_brief_brand_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.brand_id is distinct from old.brand_id
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at
    or new.shared_at is distinct from old.shared_at
    or new.origin is distinct from old.origin
    or new.review_status is distinct from old.review_status
    or new.open_for_applications is distinct from old.open_for_applications
    or new.owner_email is distinct from old.owner_email
  then
    raise exception 'a brand can only edit a brief''s title and message';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- A brief's timeline: what happened (activity) and BCN's internal notes.
-- Admin only.
-- ---------------------------------------------------------------------------
create table brief_events (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid references creators (id) on delete set null,
  kind text not null check (kind in ('activity', 'note')),
  -- An admin's email, or the brand's or creator's name.
  actor text,
  summary text not null check (length(trim(summary)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index brief_events_brief_idx on brief_events (brief_id, created_at desc);

alter table brief_events enable row level security;

-- ---------------------------------------------------------------------------
-- Every email the platform sends, with the brief/creator/brand it was
-- about when there is one. Admin only.
-- ---------------------------------------------------------------------------
create table email_log (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  delivered boolean not null,
  brief_id uuid references briefs (id) on delete set null,
  creator_id uuid references creators (id) on delete set null,
  brand_id uuid references brands (id) on delete set null,
  created_at timestamptz not null default now()
);

create index email_log_brief_idx on email_log (brief_id, created_at desc);
create index email_log_to_idx on email_log (lower(to_email), created_at desc);

alter table email_log enable row level security;

-- ---------------------------------------------------------------------------
-- Enquiries from the landing page's "Start a campaign" form. Saved before
-- the team is emailed, so one is never lost to a failed email. Admin only.
-- ---------------------------------------------------------------------------
create table leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand_name text not null,
  email text not null,
  website text,
  phone text,
  services text[] not null default '{}',
  budget text,
  message text not null default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create index leads_created_idx on leads (created_at desc);

alter table leads enable row level security;
