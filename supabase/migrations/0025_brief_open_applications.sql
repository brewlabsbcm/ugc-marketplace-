-- ============================================================================
-- "Opportunities" — a real self-serve apply flow for creators, on top of
-- the existing admin-driven shortlist model rather than replacing it. Admin
-- marks a brief `open_for_applications`; any approved creator can then see
-- it and apply (`brief_applications`). Admin reviews applications and, on
-- accepting one, adds that creator to the existing `brief_creators`
-- shortlist through the same path admin's manual shortlisting already uses
-- (see addApplicantToShortlist in app/actions/brief.ts) — everything past
-- that point (brand decision, MOU, shipping, deliverables, payment) is the
-- existing, unmodified journey.
-- ============================================================================

alter table briefs add column open_for_applications boolean not null default false;

create table brief_applications (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  message text check (message is null or length(trim(message)) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'shortlisted', 'declined')),
  applied_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (brief_id, creator_id)
);

create index brief_applications_brief_idx on brief_applications (brief_id);
create index brief_applications_creator_idx on brief_applications (creator_id);

alter table brief_applications enable row level security;

-- Additive to the existing "creator reads briefs they're accepted on" policy
-- from 0009 — Postgres RLS OR's every matching policy for the same command,
-- so this only ever widens visibility to briefs explicitly opened up, never
-- narrows the existing accepted-brief visibility.
create policy "creator reads open briefs"
  on briefs for select
  using (open_for_applications = true);

create policy "creator applies to open briefs"
  on brief_applications for insert
  with check (
    exists (
      select 1 from creators c
      where c.id = creator_id and c.auth_user_id = auth.uid() and c.status = 'approved'
    )
    and exists (select 1 from briefs b where b.id = brief_id and b.open_for_applications = true)
  );

create policy "creator reads own applications"
  on brief_applications for select
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

-- No update/delete policy for the creator — once submitted, an application
-- is append-only from their side; only admin (via the service role) moves
-- it to shortlisted/declined.
