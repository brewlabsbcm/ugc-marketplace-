-- ============================================================================
-- Creator application form: add Gender, Age group, "Who referred you", and
-- turn "Equipment available" from a single choice into checkboxes.
--
-- shoot_setup stays (existing creators keep their answer, same precedent as
-- rate_band going nullable when "Rate per video" was removed) but is no
-- longer collected — equipment is its multi-select replacement, same real
-- question, wider answer.
-- ============================================================================

alter table creators
  add column gender text check (gender in ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  add column age_group text check (age_group in ('under_18', '18_24', '25_34', '35_44', '45_plus')),
  add column referred_by text check (referred_by is null or length(referred_by) <= 120),
  add column equipment text[] not null default '{}';

alter table creators alter column shoot_setup drop not null;
