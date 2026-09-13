-- ============================================================================
-- "Rate per video" is removed from the creator application form — a
-- creator's rate is no longer collected upfront at application time.
-- creators.rate_band was `not null` (migration 0001), so new applications
-- would fail their insert without this. Existing rows are untouched; new
-- applications write null until a rate is set some other way (currently
-- only admin's edit form does, per app/actions/admin-creator.ts).
-- ============================================================================

alter table creators alter column rate_band drop not null;
