-- ============================================================================
-- Test data for the brand Approvals page — NOT a schema migration, just
-- seed data, same as seed_test_opportunities.sql. Needs migration 0035.
--
-- Which brand: the test Acme brand — the newest active brand with a login
-- whose name contains v_brand (any case), or whose contact email is
-- exactly v_brand. Change v_brand to seed a different brand. The brand it
-- picked is printed as a notice.
--
-- It reuses that brand's two newest briefs (or creates one if the brand
-- has none) and up to three existing creators, approved ones first — a
-- creator row needs a real auth user, so this does not invent creators.
-- Five requests: three waiting on the brand, one approved, one with
-- changes requested.
--
-- Safe to run more than once: it skips if that brand already has seeded
-- approvals. Every seeded row links to https://example.com/bcn-seed/, so
-- to remove it later:
--   delete from brief_approvals where link like 'https://example.com/bcn-seed/%';
--   delete from briefs where title = 'Festive launch (seed data)';
-- ============================================================================

do $$
declare
  v_brand text := 'acme';
  v_brand_id uuid;
  v_brand_name text;
  v_brief_ids uuid[];
  v_creator_ids uuid[];
  v_brief_a uuid;
  v_brief_b uuid;
begin
  select id, name into v_brand_id, v_brand_name
  from brands
  where status = 'active'
    and auth_user_id is not null
    and (name ilike '%' || v_brand || '%' or lower(contact_email) = lower(v_brand))
  order by created_at desc
  limit 1;

  if v_brand_id is null then
    raise exception 'No active brand with a login matches "%"', v_brand;
  end if;

  if exists (
    select 1 from brief_approvals a join briefs b on b.id = a.brief_id
    where b.brand_id = v_brand_id and a.link like 'https://example.com/bcn-seed/%'
  ) then
    raise notice 'Seed approvals already exist for %, nothing added.', v_brand_name;
    return;
  end if;

  select array_agg(id) into v_brief_ids
  from (select id from briefs where brand_id = v_brand_id order by created_at desc limit 2) b;

  if v_brief_ids is null then
    insert into briefs (brand_id, title, message, created_by, review_status)
    values (
      v_brand_id,
      'Festive launch (seed data)',
      'Test brief created by seed_test_approvals.sql so the Approvals page has something to show.',
      'seed@blackcoffee.media',
      'approved'
    )
    returning id into v_brief_a;
    v_brief_ids := array[v_brief_a];
  end if;

  v_brief_a := v_brief_ids[1];
  v_brief_b := coalesce(v_brief_ids[2], v_brief_ids[1]);

  select array_agg(id) into v_creator_ids
  from (
    select id from creators
    order by (status = 'approved') desc, created_at desc
    limit 3
  ) c;

  if v_creator_ids is null then
    raise exception 'No creators found. Register at least one test creator first.';
  end if;

  insert into brief_approvals (brief_id, creator_id, stage_label, link, details, status, brand_note, created_at, responded_at)
  values
  (
    v_brief_a,
    v_creator_ids[1],
    'Video',
    'https://example.com/bcn-seed/video-1',
    'First cut, 32 seconds. Hook in the first 3 seconds, product on screen by 0:08. Captions burned in.',
    'pending', null,
    now() - interval '2 hours', null
  ),
  (
    v_brief_a,
    v_creator_ids[least(2, array_length(v_creator_ids, 1))],
    'Script',
    'https://example.com/bcn-seed/script-1',
    'Two hook options in the doc. BCN recommends option B, the before/after open.',
    'pending', null,
    now() - interval '1 day', null
  ),
  (
    v_brief_b,
    v_creator_ids[least(3, array_length(v_creator_ids, 1))],
    'Video',
    'https://example.com/bcn-seed/video-2',
    'Final edit with the price card added at the end, as asked.',
    'pending', null,
    now() - interval '3 days', null
  ),
  (
    v_brief_b,
    v_creator_ids[1],
    'Script',
    'https://example.com/bcn-seed/script-2',
    'Unboxing script, 45 seconds, Hindi and English mix.',
    'approved', 'Love the opening. Go ahead.',
    now() - interval '6 days', now() - interval '5 days'
  ),
  (
    v_brief_a,
    v_creator_ids[least(2, array_length(v_creator_ids, 1))],
    'Video',
    'https://example.com/bcn-seed/video-3',
    'First cut, 40 seconds, shot at home in daylight.',
    'changes_requested', 'Please reshoot the last scene with the pack facing the camera, and trim it to 30 seconds.',
    now() - interval '8 days', now() - interval '7 days'
  );

  raise notice 'Added 5 seed approvals for %.', v_brand_name;
end $$;
