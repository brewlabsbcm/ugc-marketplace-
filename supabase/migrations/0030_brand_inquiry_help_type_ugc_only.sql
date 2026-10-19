-- ============================================================================
-- Narrows "How can we help you?" on the brand contact form (/for-brands) to
-- UGC-specific services only — "Performance Marketing" and the generic
-- "Paid Social Campaigns" don't belong on a UGC marketplace's own contact
-- form. "Paid Social Campaigns" is replaced with "UGC for Paid Ads
-- (Whitelisting/Spark Ads)" — still UGC work, just content meant to run as
-- paid social (see the Creator Agreement's own whitelisted/Spark ads
-- clause), not generic media buying.
--
-- Existing rows carrying a value no longer in the list are moved to
-- "Something else" first, so the new constraint doesn't fail on them —
-- defensive given this table may already have real submissions.
-- ============================================================================

update brand_inquiries
  set help_type = 'Something else'
  where help_type not in (
    'UGC Content Creation',
    'Creator/Influencer Partnerships',
    'Product Seeding & Gifting',
    'UGC for Paid Ads (Whitelisting/Spark Ads)',
    'Something else'
  );

alter table brand_inquiries
  drop constraint brand_inquiries_help_type_check,
  add constraint brand_inquiries_help_type_check check (help_type in (
    'UGC Content Creation',
    'Creator/Influencer Partnerships',
    'Product Seeding & Gifting',
    'UGC for Paid Ads (Whitelisting/Spark Ads)',
    'Something else'
  ));
