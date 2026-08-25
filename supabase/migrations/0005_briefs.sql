-- ============================================================================
-- Client briefs. BCM shortlists creators for a brand and emails the pitch
-- out — the brand never gets an account or a page in this product. See the
-- 2026-08-25 DECISIONS.md entry for why this is in scope now.
--
-- A shortlist is not its own object: it's just the creators attached to one
-- brief (brief_creators). No separate shortlists table until something
-- actually needs a shortlist reused across more than one brief.
-- ============================================================================

create type brief_status as enum ('draft', 'sent');

create table briefs (
  id uuid primary key default gen_random_uuid(),

  title text not null check (length(trim(title)) between 2 and 120),
  client_name text not null check (length(trim(client_name)) between 2 and 120),
  client_email text not null check (client_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message text not null default '' check (length(message) <= 4000),

  status brief_status not null default 'draft',

  -- Admin email, not a uuid FK to auth.users — admins don't have a row
  -- there (lib/admin/session.ts). Same shape problem admin_notes.author
  -- hit; briefs just gets it right from the start.
  created_by text not null,

  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table brief_creators (
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  primary key (brief_id, creator_id)
);

alter table briefs enable row level security;
alter table brief_creators enable row level security;

-- No policies on either table, deliberately — same pattern as admin_notes.
-- Zero creator or anon access under any query. The admin surface reads and
-- writes exclusively through the service-role client, gated by the admin
-- session cookie rather than RLS (see lib/admin/session.ts).
