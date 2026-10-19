-- ============================================================================
-- Reintroduces creator-entered bank details for the new Payments tab (see
-- DECISIONS.md 2026-09-28 — supersedes 0018_drop_payout_details.sql, which
-- removed the earlier payout_details table because payout was out of scope
-- at the time; it's back in scope now that BCM needs creators to supply
-- bank details for the payment cycle).
--
-- Same strictness the original table had: owning creator + service role
-- only. Admins are deliberately absent from the RLS policies below — BCM
-- processes payment via the service role directly against the database, not
-- by reading account/PAN numbers out of the admin app UI. If admin-side
-- visibility is needed later, that's a separate, deliberate decision, not a
-- side effect of adding this table.
-- ============================================================================

create table creator_payout_details (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null unique references creators (id) on delete cascade,

  account_holder_name text not null check (length(trim(account_holder_name)) between 2 and 80),
  bank_name text not null check (length(trim(bank_name)) between 2 and 80),
  account_number text not null check (account_number ~ '^[0-9]{9,18}$'),
  ifsc text not null check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  pan_number text not null check (pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table creator_payout_details enable row level security;

create policy "creator manages own payout details"
  on creator_payout_details for all
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  )
  with check (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

create function public.touch_payout_details_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger creator_payout_details_touch_updated_at
  before update on creator_payout_details
  for each row execute function public.touch_payout_details_updated_at();
