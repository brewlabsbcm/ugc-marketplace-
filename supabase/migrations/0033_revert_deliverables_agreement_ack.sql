-- ============================================================================
-- Reverts 0031_deliverables_agreement_ack.sql — the on-platform "creator
-- must acknowledge before script unlocks" gate turned out to be redundant:
-- the real Creator Agreement (migration 0023) and the existing MOU process
-- already cover this before a creator ever gets this far. shareScript()
-- goes back to working exactly as it did before 0031.
--
-- `if exists` throughout since 0031 may never have been run against this
-- database at all (migrations in this project are applied manually, in
-- order, and this one is being reverted in the same session it shipped
-- in) — this migration is safe to run whether or not 0031 ever landed.
--
-- The OTHER thing 0031 did — dropping the stale "brand updates own
-- decisions" policy on brief_creators — is a real, unrelated security fix
-- (brands have had no legitimate write path to that table since the
-- brand-approval step was removed) and is deliberately NOT reverted here.
-- ============================================================================

drop trigger if exists brief_creators_guard_creator_ack on brief_creators;
drop function if exists public.guard_creator_deliverables_ack();
drop policy if exists "creator acknowledges own deliverables agreement" on brief_creators;

alter table brief_creators
  drop column if exists deliverables_agreement_ack_at;
