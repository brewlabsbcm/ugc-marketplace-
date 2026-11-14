-- ============================================================================
-- Find work: a creator can apply at the brief's fee, or suggest their own
-- with a reason, on briefs BCN marked negotiable (DECISIONS.md 2026-11-14).
-- The suggestion sits on the application, so BCN sees it beside the
-- applicant and answers with an offer from the campaign page.
--
-- Additive and safe to run again. The existing "creator applies to open
-- briefs" policy already covers these columns.
-- ============================================================================

alter table brief_applications
  add column if not exists suggested_fee integer check (suggested_fee is null or suggested_fee between 1 and 10000000),
  add column if not exists fee_reason text check (fee_reason is null or length(trim(fee_reason)) between 10 and 1000);

alter table brief_applications drop constraint if exists brief_applications_fee_needs_reason;
alter table brief_applications add constraint brief_applications_fee_needs_reason check (suggested_fee is null or fee_reason is not null);
