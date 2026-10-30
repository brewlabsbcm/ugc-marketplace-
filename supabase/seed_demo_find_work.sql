-- ============================================================================
-- Demo data for the creator Find work page — NOT a schema migration, just
-- seed data, like seed_test_opportunities.sql (which predates migration
-- 0036 and no longer runs as-is). Needs migrations up to 0036.
--
-- Which creator: the Karan Frame demo account — the newest creator whose
-- name contains v_creator (any case), or whose email is exactly v_creator.
-- The creator it picked is printed as a notice, along with anything that
-- would still keep them off Find work (the page needs an approved creator
-- with a password set and the current agreement accepted).
--
-- Adds three fictional demo brands (no logins) and six open, approved
-- briefs from them, open to every category. Find work shows open briefs to
-- every approved creator, so other approved creators will see these too.
-- Karan gets a pending application on one of them, so the "Applied" state
-- shows as well. Once migration 0041 is applied, each brief also gets
-- BCN's creator pay (lower than the brand's price), which is the price Find
-- work shows; re-run this after applying 0041 to add it.
--
-- Safe to run more than once: the briefs are only added if the demo brands
-- have none yet. Every demo brand's contact email ends in
-- @demo-seed.example.com, so to remove all of it later (briefs and the
-- application go with the brands):
--   delete from brands where contact_email like '%@demo-seed.example.com';
-- ============================================================================

do $$
declare
  v_creator text := 'karan';
  v_current_agreement integer := 2; -- CURRENT_AGREEMENT_VERSION in lib/agreement.ts
  v_creator_id uuid;
  v_creator_name text;
  v_creator_status text;
  v_password_set_at timestamptz;
  v_applied_brief uuid;
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'briefs'
      and column_name in ('content_format', 'required_platform') and data_type != 'ARRAY'
  ) then
    raise exception 'Run migrations/0036_brief_multi_select_format_platform.sql first: briefs.content_format and required_platform are still single values, and the app expects lists.';
  end if;

  select id, full_name, status::text, password_set_at
  into v_creator_id, v_creator_name, v_creator_status, v_password_set_at
  from creators
  where full_name ilike '%' || v_creator || '%' or lower(email) = lower(v_creator)
  order by created_at desc
  limit 1;

  if v_creator_id is null then
    raise exception 'No creator matches "%"', v_creator;
  end if;

  insert into brands (name, contact_email, status)
  select v.name, v.email, 'active'
  from (values
    ('Glow Theory', 'hello@demo-seed.example.com'),
    ('Fuelup Snacks', 'team@demo-seed.example.com'),
    ('Northloop Home', 'brand@demo-seed.example.com')
  ) as v (name, email)
  where not exists (select 1 from brands b where b.contact_email = v.email);

  if exists (
    select 1 from briefs bf join brands b on b.id = bf.brand_id
    where b.contact_email like '%@demo-seed.example.com'
  ) then
    raise notice 'Demo briefs already exist, no briefs added.';
  else
    insert into briefs (
      brand_id, title, message, created_by, open_for_applications, review_status,
      deliverables, estimated_pay, content_format, deadline, required_platform
    )
    select b.id, v.title, v.message, 'seed@blackcoffee.media', true, 'approved',
      v.deliverables, v.pay, v.formats::content_format[], current_date + v.days, v.platforms::social_platform[]
    from (values
      (
        'hello@demo-seed.example.com',
        'Winter skincare GRWM',
        'Film a get-ready-with-me using our new winter moisturiser. Keep it casual and real, no hard selling. Morning light at home works best.',
        '1 Reel (30 to 45 seconds) and 2 Stories',
        '₹10,000 to ₹20,000',
        array['reel', 'story'], 14, array['instagram']
      ),
      (
        'hello@demo-seed.example.com',
        'Sunscreen myth-busting',
        'Pick three sunscreen myths and bust them while you apply ours. Talking to camera, quick cuts, captions on.',
        '1 Reel and 1 YouTube Short (same edit)',
        '₹5,000 to ₹10,000',
        array['reel', 'youtube_short'], 10, array['instagram', 'youtube']
      ),
      (
        'team@demo-seed.example.com',
        'Protein bar taste test',
        'Honest first reactions to our three new flavours. Funny and relatable beats polished.',
        '1 YouTube Short and 3 Stories',
        '₹5,000 to ₹10,000',
        array['youtube_short', 'story'], 7, array['youtube', 'instagram']
      ),
      (
        'team@demo-seed.example.com',
        'Office snack drawer reveal',
        'Show what is in your work-from-home snack drawer, with our trail mix as the hero. Shot on your phone is perfect.',
        '1 Reel (20 to 30 seconds)',
        'Under ₹5,000',
        array['reel'], 12, array['instagram']
      ),
      (
        'brand@demo-seed.example.com',
        'Smart plug unboxing and setup',
        'Unbox our smart plug, set it up in the app, and show one real way you use it at home.',
        '1 long-form video (3 to 5 minutes)',
        '₹20,000 to ₹35,000',
        array['long_form_video'], 21, array['youtube']
      ),
      (
        'brand@demo-seed.example.com',
        'Small balcony makeover',
        'Before and after of a small balcony styled with our planters and lights. Time-lapse welcome.',
        '1 Reel and 1 carousel post',
        '₹10,000 to ₹20,000',
        array['reel', 'static_post'], 18, array['instagram']
      )
    ) as v (email, title, message, deliverables, pay, formats, days, platforms)
    join brands b on b.contact_email = v.email;
  end if;

  -- BCN's own price per creator (migration 0041), only if that table exists.
  if to_regclass('public.brief_pricing') is not null then
    insert into brief_pricing (brief_id, creator_pay)
    select bf.id, v.pay
    from (values
      ('Winter skincare GRWM', 8000),
      ('Sunscreen myth-busting', 4000),
      ('Protein bar taste test', 4000),
      ('Office snack drawer reveal', 2500),
      ('Smart plug unboxing and setup', 15000),
      ('Small balcony makeover', 8000)
    ) as v (title, pay)
    join briefs bf on bf.title = v.title
    join brands b on b.id = bf.brand_id and b.contact_email like '%@demo-seed.example.com'
    on conflict (brief_id) do nothing;
  else
    raise notice 'Migration 0041 is not applied yet, so the demo briefs have no creator pay. Re-run this after applying it.';
  end if;

  select bf.id into v_applied_brief
  from briefs bf join brands b on b.id = bf.brand_id
  where b.contact_email = 'team@demo-seed.example.com' and bf.title = 'Protein bar taste test'
  limit 1;

  insert into brief_applications (brief_id, creator_id, message, status, applied_at)
  values (
    v_applied_brief, v_creator_id,
    'I post honest food reviews every week and my audience loves taste tests. Happy to film this weekend.',
    'pending', now() - interval '1 day'
  )
  on conflict (brief_id, creator_id) do nothing;

  raise notice 'Find work demo data is in place for %.', v_creator_name;

  if v_creator_status != 'approved' then
    raise notice 'Heads up: % is "%", not approved, so Find work sends them to the dashboard.', v_creator_name, v_creator_status;
  end if;
  if v_password_set_at is null then
    raise notice 'Heads up: % has not set a password yet.', v_creator_name;
  end if;
  if not exists (
    select 1 from creator_agreement_acceptances
    where creator_id = v_creator_id and agreement_version = v_current_agreement
  ) then
    raise notice 'Heads up: % has not accepted agreement version %.', v_creator_name, v_current_agreement;
  end if;
end $$;
