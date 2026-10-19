-- ============================================================================
-- The three-way "how much work can you take on right now" chip on the
-- Availability page — a fixed preset, not a date/calendar field (deliberately
-- out of scope for this platform). Only meaningful when the creator is
-- toggled Available; left null otherwise or if they haven't picked one.
-- ============================================================================

alter table creators
  add column shoot_capacity text
    check (shoot_capacity is null or shoot_capacity in ('1-2 shoots', '3-5 shoots', '6+ shoots'));
