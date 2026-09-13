-- ============================================================================
-- Admin flow redesign: the full campaign lifecycle, not just script/video.
--
-- Two additions:
--   1. A real "Share with Brand" gate. Until now a brief was visible in the
--      brand's dashboard the instant it existed (see the 2026-09-01 entry in
--      DECISIONS.md) — deliberate at the time, but admin now wants to build
--      and review a shortlist privately before the brand ever sees it.
--      briefs.shared_at is the single gate; every brand-facing SELECT policy
--      that touches a brief (briefs itself, its shortlist, its deliverables)
--      requires it, not just the brand_id match, so an unshared brief is
--      invisible end to end rather than filtered app-side.
--   2. The rest of the real campaign lifecycle — commercials, MOU, shipping,
--      finalization, completion — as flat nullable timestamp/status columns
--      on brief_creators, same lightweight pattern deliverables.
--      admin_decided_at/brand_decided_at already uses. These are all things
--      that happen externally (email, courier, WhatsApp); admin just
--      records that they happened. Script/video/feedback/revisions are
--      untouched — the existing deliverables table already covers that part
--      of the journey.
-- ============================================================================

alter table briefs add column shared_at timestamptz;

drop policy "brand reads own briefs" on briefs;
create policy "brand reads own briefs"
  on briefs for select
  using (
    shared_at is not null
    and exists (select 1 from brands where brands.id = briefs.brand_id and brands.auth_user_id = auth.uid())
  );

drop policy "brand reads own brief shortlists" on brief_creators;
create policy "brand reads own brief shortlists"
  on brief_creators for select
  using (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id
        and brands.auth_user_id = auth.uid()
        and briefs.shared_at is not null
    )
  );

drop policy "brand updates own decisions" on brief_creators;
create policy "brand updates own decisions"
  on brief_creators for update
  using (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id
        and brands.auth_user_id = auth.uid()
        and briefs.shared_at is not null
    )
  )
  with check (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id
        and brands.auth_user_id = auth.uid()
        and briefs.shared_at is not null
    )
  );

drop policy "brand reads cleared deliverables" on deliverables;
create policy "brand reads cleared deliverables"
  on deliverables for select
  using (
    status <> 'pending_admin'
    and exists (
      select 1 from briefs join brands on brands.id = briefs.brand_id
      where briefs.id = deliverables.brief_id
        and brands.auth_user_id = auth.uid()
        and briefs.shared_at is not null
    )
  );

-- ---------------------------------------------------------------------------
-- The rest of the creator journey: commercials -> MOU -> finalized ->
-- shipping -> (script/video, unchanged) -> completed.
-- ---------------------------------------------------------------------------

create type shipping_status_type as enum ('not_shipped', 'shipped', 'delivered');

alter table brief_creators
  add column commercial_rate text,
  add column commercial_notes text,
  add column commercials_agreed_at timestamptz,
  add column mou_link text,
  add column mou_sent_at timestamptz,
  add column mou_received_at timestamptz,
  add column finalized_at timestamptz,
  add column shipping_status shipping_status_type not null default 'not_shipped',
  add column shipping_tracking text,
  add column shipped_at timestamptz,
  add column delivered_at timestamptz,
  add column completed_at timestamptz;

-- Extends the existing reassignment guard: a brand's own session may still
-- only ever change `decision` on its own row. Every journey field above is
-- admin recording something that happened externally, not something a
-- brand does in-app — same reasoning guard_deliverable_transition already
-- applies to lock brand writes down to just status/feedback.
create or replace function public.guard_brief_creator_reassignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.brief_id is distinct from old.brief_id or new.creator_id is distinct from old.creator_id then
    raise exception 'a brand cannot reassign a shortlist entry, only decide on it';
  end if;

  if new.commercial_rate is distinct from old.commercial_rate
     or new.commercial_notes is distinct from old.commercial_notes
     or new.commercials_agreed_at is distinct from old.commercials_agreed_at
     or new.mou_link is distinct from old.mou_link
     or new.mou_sent_at is distinct from old.mou_sent_at
     or new.mou_received_at is distinct from old.mou_received_at
     or new.finalized_at is distinct from old.finalized_at
     or new.shipping_status is distinct from old.shipping_status
     or new.shipping_tracking is distinct from old.shipping_tracking
     or new.shipped_at is distinct from old.shipped_at
     or new.delivered_at is distinct from old.delivered_at
     or new.completed_at is distinct from old.completed_at then
    raise exception 'only admin records campaign journey updates';
  end if;

  return new;
end;
$$;
