-- ============================================================================
-- Test data for the Opportunities card UI — NOT a schema migration, just
-- seed data. Not numbered into supabase/migrations/ on purpose: this is
-- throwaway content to look at, not part of the app's real schema history.
--
-- Safe to run more than once: creates one "Test Brand (seed data)" brand
-- if it doesn't already exist, then five open+approved briefs for it, but
-- only if that brand doesn't already have briefs (so re-running this
-- doesn't pile up duplicates). To see this data, run it, then log in as
-- any approved test creator and open Opportunities — all five are open to
-- every category (no brief_target_categories rows), so every creator sees
-- all of them regardless of migration 0032's category-targeting feature.
--
-- To remove this test data later: delete from briefs where brand_id in
-- (select id from brands where name = 'Test Brand (seed data)');
-- then delete from brands where name = 'Test Brand (seed data)';
-- ============================================================================

do $$
declare
  v_brand_id uuid;
  v_existing_count integer;
begin
  select id into v_brand_id from brands where name = 'Test Brand (seed data)' limit 1;

  if v_brand_id is null then
    insert into brands (name, contact_email, status)
    values ('Test Brand (seed data)', 'test-brand@blackcoffee.media', 'active')
    returning id into v_brand_id;
  end if;

  select count(*) into v_existing_count from briefs where brand_id = v_brand_id;

  if v_existing_count = 0 then
    insert into briefs (
      brand_id, title, message, created_by, open_for_applications, review_status,
      deliverables, estimated_pay, content_format, deadline, required_platform
    ) values
    (
      v_brand_id,
      'Skincare GRWM — Winter Launch',
      'Looking for creators to film a get-ready-with-me using our new winter moisturizer range. Keep it casual and authentic — no hard selling.',
      'seed@blackcoffee.media',
      true,
      'approved',
      '1 Instagram Reel (30-45s)',
      '₹12,000 - ₹18,000',
      'reel'::content_format,
      current_date + interval '14 days',
      'instagram'::social_platform
    ),
    (
      v_brand_id,
      'Protein Bar Taste Test',
      'Honest first-impressions taste test of our 3 new protein bar flavors. Comedic/relatable tone preferred over polished.',
      'seed@blackcoffee.media',
      true,
      'approved',
      '1 YouTube Short + 3 Instagram Stories',
      '₹8,000 - ₹12,000',
      'youtube_short'::content_format,
      current_date + interval '10 days',
      'youtube'::social_platform
    ),
    (
      v_brand_id,
      'Smart Home Gadget Unboxing',
      'Unbox and demo our new smart plug — show the app setup flow and one real use case in your own home.',
      'seed@blackcoffee.media',
      true,
      'approved',
      '1 long-form video (3-5 min)',
      '₹20,000 - ₹25,000',
      'long_form_video'::content_format,
      current_date + interval '21 days',
      'youtube'::social_platform
    ),
    (
      v_brand_id,
      'Activewear Try-On Haul',
      'Try-on haul featuring 4 pieces from our new drop. Mix of studio and outdoor/gym footage welcome.',
      'seed@blackcoffee.media',
      true,
      'approved',
      '1 Instagram Reel + static carousel post',
      '₹10,000 - ₹15,000',
      'reel'::content_format,
      current_date + interval '12 days',
      'instagram'::social_platform
    ),
    (
      v_brand_id,
      'Budgeting App Explainer',
      'Walk through 3 features of our budgeting app that actually helped you save money. Keep it genuine, not scripted-sounding.',
      'seed@blackcoffee.media',
      true,
      'approved',
      '1 Instagram Story series (5-7 frames)',
      '₹6,000 - ₹9,000',
      'story'::content_format,
      current_date + interval '7 days',
      'instagram'::social_platform
    );
  end if;
end $$;
