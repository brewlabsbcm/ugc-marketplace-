-- ============================================================================
-- "Content format" and "Platform" on a brief become multi-select — a brief
-- can genuinely call for more than one of either (e.g. a Reel AND a Story,
-- for Instagram AND YouTube), which the single-value columns from
-- 0029_brief_opportunity_fields.sql couldn't represent. Converts both to
-- arrays of the same enum types; any existing single value becomes a
-- one-element array, null stays null.
-- ============================================================================

alter table briefs
  alter column content_format type content_format[]
  using (case when content_format is null then null else array[content_format]::content_format[] end);

alter table briefs
  alter column required_platform type social_platform[]
  using (case when required_platform is null then null else array[required_platform]::social_platform[] end);
