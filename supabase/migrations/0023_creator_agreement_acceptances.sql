-- ============================================================================
-- Mandatory Creator Agreement gate. A creator must accept the current
-- agreement version before reaching the dashboard/briefs/profile/settings —
-- enforced server-side (app/creator/*/page.tsx each check
-- hasAcceptedCurrentAgreement), with this table as the durable, versioned
-- record of who accepted what and when.
--
-- Append-only by design: only select/insert policies exist below, so RLS
-- blocks update and delete outright for every non-owner role — a creator
-- (or anyone else without a superuser/service-role connection) cannot alter
-- or erase a past acceptance. Bumping CURRENT_AGREEMENT_VERSION in
-- lib/agreement.ts requires a fresh acceptance row for the new version;
-- old rows for prior versions are kept as history, never overwritten.
-- ============================================================================

create table creator_agreement_acceptances (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators (id) on delete cascade,
  agreement_version integer not null,
  accepted_at timestamptz not null default now(),
  unique (creator_id, agreement_version)
);

create index creator_agreement_acceptances_creator_idx on creator_agreement_acceptances (creator_id);

alter table creator_agreement_acceptances enable row level security;

create policy "creator reads own agreement acceptances"
  on creator_agreement_acceptances for select
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

create policy "creator records own agreement acceptance"
  on creator_agreement_acceptances for insert
  with check (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

create policy "admins read agreement acceptances"
  on creator_agreement_acceptances for select
  using (public.is_admin());
