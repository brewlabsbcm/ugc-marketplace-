-- ============================================================================
-- Payout is out of scope for this phase — removed completely, not just
-- unlinked from the nav. `creator_payout_details` has zero rows (verified
-- before writing this migration), so there's no real financial/identity
-- data to lose: no bank account numbers, no PAN numbers, nothing.
--
-- Drops, in dependency order: the table (which takes its trigger and RLS
-- policies with it), the trigger function, and the now-unused
-- payout_method enum.
-- ============================================================================

drop table if exists creator_payout_details;
drop function if exists public.guard_payout_verification();
drop type if exists payout_method;
