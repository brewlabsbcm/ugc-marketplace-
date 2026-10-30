-- ============================================================================
-- A brief's size and budget as numbers, asked for on the brand's create-
-- brief form: how many creators, how many videos, and the brand's maximum
-- budget for the whole brief (in rupees). Pay per creator stays in the
-- existing `estimated_pay` text column, now picked from a fixed list of
-- ranges on the brand's form.
--
-- Purely additive and nullable: existing briefs, and admin briefs that
-- don't set them, are unaffected. Brands can already set and edit every
-- brief column except the ones migration 0026's guard trigger names, so
-- no policy change is needed.
-- ============================================================================

alter table briefs
  add column creators_needed integer check (creators_needed > 0),
  add column videos_needed integer check (videos_needed > 0),
  add column max_budget integer check (max_budget >= 0);
