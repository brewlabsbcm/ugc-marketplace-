-- ============================================================================
-- Slots, dropping a creator, and a script for the whole brief (30 Nov 2026).
-- Additive and safe to run twice. No row is changed. Run after 0062, and don't
-- run 0062 again after this one (it refuses, and changes nothing).
--
-- 1. Slots. A brief that asks for 5 creators has 5 slots. An open offer, an
--    agreed creator, or a profile waiting with the brand holds one. Any number
--    can apply; an offer needs a free slot. When the last one is agreed the
--    brief closes to applications by itself. A brief with no number of
--    creators (older ones) has no limit, as before.
--
-- 2. Dropping. A creator who agreed and then disappeared blocked the campaign
--    for good: the deal can't be withdrawn and the campaign can't be completed
--    or cancelled. BCN can drop them and record what is owed, zero included.
--    The campaign waits until an amount above zero is marked paid.
--
-- 3. A script link on the brief, shared with each creator once they sign.
-- ============================================================================

begin;

alter table briefs add column if not exists script_link text check (script_link is null or (script_link ~* '^https?://' and length(script_link) <= 1000));

alter table campaign_creators
  add column if not exists dropped_by text,
  add column if not exists drop_reason text check (drop_reason is null or length(drop_reason) <= 500),
  add column if not exists settlement_paid_on date,
  add column if not exists settlement_reference text check (settlement_reference is null or length(trim(settlement_reference)) between 4 and 64);

-- A creator reads their own row (0057). Not BCN's reason, or who on the team did it.
revoke select on campaign_creators from anon, authenticated;
grant select (campaign_id, creator_id, agreement_sent_at, signed_at, signed_feedback, dropped_at, created_at) on campaign_creators to authenticated;

create or replace function public.is_dropped(p_campaign uuid, p_creator uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from campaign_creators cc where cc.campaign_id = p_campaign and cc.creator_id = p_creator and cc.dropped_at is not null);
$$;
revoke all on function public.is_dropped(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_dropped(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 1. Slots
-- ---------------------------------------------------------------------------
-- Who holds a slot on a brief. An offer past its deadline holds none, unless
-- the campaign is paused (its offers get that time back).
create or replace function public.brief_slot_holders(p_brief uuid)
returns table (creator_id uuid, agreed boolean)
language sql
stable
security definer
set search_path = public
as $$
  with b as (
    select br.id, br.campaign_id, c.status from briefs br join campaigns c on c.id = br.campaign_id where br.id = p_brief
  ),
  deals as (
    select t.creator_id, t.offer_state from brief_creator_tracking t, b
    where t.brief_id = b.id
      and (t.offer_state = 'accepted'
        or (t.offer_state in ('offered', 'countered') and (b.status = 'paused' or t.offer_expires_at is null or t.offer_expires_at > now())))
      and not exists (select 1 from campaign_creators cc where cc.campaign_id = b.campaign_id and cc.creator_id = t.creator_id and cc.dropped_at is not null)
  ),
  latest as (
    select distinct on (a.creator_id) a.creator_id, a.status from brief_approvals a
    where a.brief_id = p_brief and a.stage_label = 'Creator'
    order by a.creator_id, a.created_at desc
  )
  select d.creator_id, d.offer_state = 'accepted' from deals d
  union all
  -- With the brand, or approved by it and not offered yet.
  select l.creator_id, false from latest l
  where l.status in ('pending', 'approved')
    and not exists (select 1 from brief_creator_tracking t where t.brief_id = p_brief and t.creator_id = l.creator_id);
$$;
revoke all on function public.brief_slot_holders(uuid) from public, anon, authenticated;
grant execute on function public.brief_slot_holders(uuid) to service_role;

create or replace function public.guard_slots()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_needed integer;
  v_campaign uuid;
  v_taken integer;
begin
  if tg_op = 'UPDATE' and new.offer_state is not distinct from old.offer_state then
    return new;
  end if;
  if new.offer_state not in ('offered', 'accepted') then
    return new;
  end if;
  -- One at a time per brief, so two people can't take the last slot.
  select creators_needed, campaign_id into v_needed, v_campaign from briefs where id = new.brief_id for update;

  if public.is_dropped(v_campaign, new.creator_id) then
    raise exception 'This creator was dropped from the campaign.' using errcode = 'check_violation';
  end if;
  if v_needed is null then
    return new;
  end if;

  if new.offer_state = 'accepted' then
    select count(*) into v_taken from brief_slot_holders(new.brief_id) h where h.agreed and h.creator_id <> new.creator_id;
    if v_taken >= v_needed then
      raise exception 'All the places on this brief are taken.' using errcode = 'check_violation';
    end if;
  else
    -- A counter-offer keeps the slot it already had.
    if tg_op = 'UPDATE' and old.offer_state = 'countered' then
      return new;
    end if;
    select count(distinct h.creator_id) into v_taken from brief_slot_holders(new.brief_id) h where h.creator_id <> new.creator_id;
    if v_taken >= v_needed then
      raise exception 'All % slots on this brief are taken.', v_needed using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creator_tracking_guard_slots on brief_creator_tracking;
create trigger brief_creator_tracking_guard_slots
  before insert or update of offer_state on brief_creator_tracking
  for each row execute function public.guard_slots();

-- A brief sent to the brand for a profile holds a slot too.
create or replace function public.guard_profile_slot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_needed integer;
  v_campaign uuid;
  v_taken integer;
begin
  if new.stage_label <> 'Creator' then
    return new;
  end if;
  select creators_needed, campaign_id into v_needed, v_campaign from briefs where id = new.brief_id for update;
  if public.is_dropped(v_campaign, new.creator_id) then
    raise exception 'This creator was dropped from the campaign.' using errcode = 'check_violation';
  end if;
  if v_needed is null then
    return new;
  end if;
  select count(distinct h.creator_id) into v_taken from brief_slot_holders(new.brief_id) h where h.creator_id <> new.creator_id;
  if v_taken >= v_needed then
    raise exception 'All % slots on this brief are taken.', v_needed using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists brief_approvals_guard_slot on brief_approvals;
create trigger brief_approvals_guard_slot
  before insert on brief_approvals
  for each row execute function public.guard_profile_slot();

-- The last slot agreed closes the brief to applications. People already
-- waiting stay, in case someone drops out.
create or replace function public.close_full_brief()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_needed integer;
  v_agreed integer;
begin
  select creators_needed into v_needed from briefs where id = new.brief_id;
  if v_needed is null then
    return new;
  end if;
  select count(*) into v_agreed from brief_slot_holders(new.brief_id) h where h.agreed;
  if v_agreed >= v_needed then
    update briefs set open_for_applications = false where id = new.brief_id and open_for_applications;
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creator_tracking_close_full on brief_creator_tracking;
create trigger brief_creator_tracking_close_full
  after insert or update of offer_state on brief_creator_tracking
  for each row when (new.offer_state = 'accepted')
  execute function public.close_full_brief();

create or replace function public.guard_brief_slots()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_held integer;
  v_agreed integer;
begin
  if new.creators_needed is null then
    return new;
  end if;
  select count(distinct h.creator_id), count(*) filter (where h.agreed) into v_held, v_agreed from brief_slot_holders(new.id) h;
  if new.creators_needed is distinct from old.creators_needed and new.creators_needed < v_held then
    raise exception '% creators already have a slot on this brief, so it can''t need fewer.', v_held using errcode = 'check_violation';
  end if;
  if new.open_for_applications and not old.open_for_applications and v_agreed >= new.creators_needed then
    raise exception 'All % slots on this brief are agreed.', new.creators_needed using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists briefs_guard_slots on briefs;
create trigger briefs_guard_slots
  before update of creators_needed, open_for_applications on briefs
  for each row execute function public.guard_brief_slots();

-- ---------------------------------------------------------------------------
-- 2. Dropping a creator
-- ---------------------------------------------------------------------------
create or replace function public.guard_drop()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.dropped_at is null and new.dropped_at is not null then
    if public.has_live_invoice(new.campaign_id, new.creator_id) then
      raise exception 'This creator has invoiced the campaign, so they can''t be dropped. Pay it or send it back.' using errcode = 'check_violation';
    end if;
    if new.settlement_amount is null then
      raise exception 'Record what is owed, even if it is zero.' using errcode = 'check_violation';
    end if;
  elsif old.dropped_at is not null and (new.dropped_at is null or new.settlement_amount is distinct from old.settlement_amount) then
    raise exception 'A drop can''t be changed. Offer them new work in another campaign.' using errcode = 'check_violation';
  end if;
  if new.settlement_paid_on is not null and new.settlement_paid_on is distinct from old.settlement_paid_on then
    if new.dropped_at is null or coalesce(new.settlement_amount, 0) = 0 then
      raise exception 'There is nothing to pay.' using errcode = 'check_violation';
    end if;
    if old.settlement_paid_on is not null then
      raise exception 'This is already paid.' using errcode = 'check_violation';
    end if;
    if new.settlement_paid_on > public.today_ist() then
      raise exception 'The payment date can''t be in the future.' using errcode = 'check_violation';
    end if;
    if new.settlement_reference is null then
      raise exception 'Enter the UTR from the bank.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_creators_guard_drop on campaign_creators;
create trigger campaign_creators_guard_drop
  before update on campaign_creators
  for each row execute function public.guard_drop();

-- All of it or none of it: the drop, and the creator off every brief.
create or replace function public.drop_creator(p_campaign uuid, p_creator uuid, p_amount integer, p_reason text, p_actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  select status into v_status from campaigns where id = p_campaign for update;
  if v_status is null or v_status not in ('live', 'paused') then
    raise exception 'Only a live or paused campaign can drop a creator.' using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = p_campaign and t.creator_id = p_creator and t.offer_state = 'accepted'
  ) then
    raise exception 'This creator has no agreed work on the campaign.' using errcode = 'check_violation';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Record what is owed, even if it is zero.' using errcode = 'check_violation';
  end if;
  insert into campaign_creators (campaign_id, creator_id) values (p_campaign, p_creator) on conflict do nothing;
  if public.is_dropped(p_campaign, p_creator) then
    raise exception 'This creator has already been dropped.' using errcode = 'check_violation';
  end if;
  update campaign_creators
    set dropped_at = now(), settlement_amount = p_amount, drop_reason = nullif(trim(p_reason), ''), dropped_by = p_actor
    where campaign_id = p_campaign and creator_id = p_creator;
  -- Any other offer still open in this campaign goes with it.
  update deal_offers o set outcome = 'withdrawn', decided_at = now()
    from briefs b where b.id = o.brief_id and b.campaign_id = p_campaign and o.creator_id = p_creator and o.outcome is null;
  update brief_creator_tracking t set offer_state = 'withdrawn', updated_at = now(), updated_by = p_actor
    from briefs b where b.id = t.brief_id and b.campaign_id = p_campaign and t.creator_id = p_creator and t.offer_state in ('offered', 'countered');
  update brief_creators bc set decision = 'rejected', decided_at = now()
    from briefs b where b.id = bc.brief_id and b.campaign_id = p_campaign and bc.creator_id = p_creator;
end;
$$;
revoke all on function public.drop_creator(uuid, uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.drop_creator(uuid, uuid, integer, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Accepting an application. A creator applied at the brief's budget, or at a
-- price of their own: BCN saying yes is the agreement, with no second round.
-- One step, all of it or none: the deal, the offer it came from (theirs), and
-- the application answered. The fees must add up to what they asked for;
-- any other amount is a counter-offer, sent the usual way.
-- ---------------------------------------------------------------------------
create or replace function public.accept_application(p_application uuid, p_videos integer, p_fee_video integer, p_statics integer, p_fee_static integer, p_actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a brief_applications%rowtype;
  br briefs%rowtype;
  v_price integer;
  v_offer uuid;
  v_theirs boolean;
begin
  select * into a from brief_applications where id = p_application for update;
  if not found or a.status <> 'pending' then
    raise exception 'This application has already been answered.' using errcode = 'check_violation';
  end if;
  select * into br from briefs where id = a.brief_id;
  if br.review_status <> 'approved' then
    raise exception 'Accept the brief first.' using errcode = 'check_violation';
  end if;
  if br.deadline is not null and br.deadline < public.today_ist() then
    raise exception 'This brief''s deadline has passed. Change it first.' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from creators c where c.id = a.creator_id and c.status = 'approved' and c.left_at is null) then
    raise exception 'This creator is no longer on the roster.' using errcode = 'check_violation';
  end if;
  v_price := coalesce(a.suggested_fee, (select creator_pay from brief_pricing where brief_id = a.brief_id));
  if v_price is null then
    raise exception 'There is no price to accept. Send an offer instead.' using errcode = 'check_violation';
  end if;
  if coalesce(p_videos, 0) + coalesce(p_statics, 0) < 1 then
    raise exception 'Add a video or a static.' using errcode = 'check_violation';
  end if;
  if (p_videos > 0 and coalesce(p_fee_video, 0) < 1) or (p_statics > 0 and coalesce(p_fee_static, 0) < 1) then
    raise exception 'Set a fee for each kind.' using errcode = 'check_violation';
  end if;
  if p_videos::bigint * coalesce(p_fee_video, 0) + p_statics::bigint * coalesce(p_fee_static, 0) <> v_price then
    raise exception 'That adds up to %, not the % they asked for. Send it as an offer instead.', p_videos::bigint * coalesce(p_fee_video, 0) + p_statics::bigint * coalesce(p_fee_static, 0), v_price using errcode = 'check_violation';
  end if;
  v_theirs := a.suggested_fee is not null and length(trim(coalesce(a.fee_reason, ''))) >= 10;

  insert into brief_creators (brief_id, creator_id) values (a.brief_id, a.creator_id) on conflict do nothing;
  -- Takes a slot like any offer (guard_slots), and is agreed straight after.
  insert into brief_creator_tracking (brief_id, creator_id, videos, rate_per_video, statics, rate_per_static, offer_state, offer_final, offer_sent_at, offer_expires_at, accepted_at, updated_by, updated_at)
  values (a.brief_id, a.creator_id, p_videos, case when p_videos > 0 then p_fee_video else 0 end, p_statics, case when p_statics > 0 then p_fee_static end, 'offered', false, now(), now() + interval '48 hours', null, p_actor, now())
  on conflict (brief_id, creator_id) do update set
    videos = excluded.videos, rate_per_video = excluded.rate_per_video, statics = excluded.statics, rate_per_static = excluded.rate_per_static,
    offer_state = 'offered', offer_final = false, offer_sent_at = now(), offer_expires_at = excluded.offer_expires_at, accepted_at = null, updated_by = p_actor, updated_at = now();
  update deal_offers set outcome = 'superseded', decided_at = now() where brief_id = a.brief_id and creator_id = a.creator_id and outcome is null;
  insert into deal_offers (brief_id, creator_id, from_party, videos, fee_per_video, statics, fee_per_static, reason, created_by)
  values (a.brief_id, a.creator_id, case when v_theirs then 'creator' else 'bcn' end, p_videos, case when p_videos > 0 then p_fee_video else 0 end, p_statics, case when p_statics > 0 then p_fee_static else 0 end, case when v_theirs then a.fee_reason end, p_actor)
  returning id into v_offer;

  perform public.accept_deal(a.brief_id, a.creator_id, v_offer, null, p_actor);
  update brief_applications set status = 'shortlisted', decided_at = now() where id = p_application;
end;
$$;
revoke all on function public.accept_application(uuid, integer, integer, integer, integer, text) from public, anon, authenticated;
grant execute on function public.accept_application(uuid, integer, integer, integer, integer, text) to service_role;

-- Same function as 0062; a dropped creator sends no more work.
create or replace function public.guard_deliverable_deal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t brief_creator_tracking%rowtype;
  v_campaign uuid;
  v_status text;
begin
  if new.type <> 'video' then
    return new;
  end if;
  select b.campaign_id, c.status into v_campaign, v_status from briefs b join campaigns c on c.id = b.campaign_id where b.id = new.brief_id;

  if (tg_op = 'INSERT' or new.content is distinct from old.content) and public.is_dropped(v_campaign, new.creator_id) then
    raise exception 'Your work on this campaign has ended.' using errcode = 'check_violation';
  end if;

  if tg_op = 'INSERT' then
    select * into t from brief_creator_tracking where brief_id = new.brief_id and creator_id = new.creator_id;
    if found then
      if t.offer_state <> 'accepted' then
        raise exception 'There is no agreed work for this creator on this brief.' using errcode = 'check_violation';
      end if;
      if (new.slot <= 20 and new.slot > coalesce(t.videos, 1)) or (new.slot > 20 and new.slot - 20 > t.statics) then
        raise exception 'That is not part of what this creator agreed to.' using errcode = 'check_violation';
      end if;
    end if;
    if v_status is distinct from 'live' then
      raise exception 'This campaign is not live, so work can''t be sent.' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if old.status = 'approved' and new.status <> 'approved' and public.has_live_invoice(v_campaign, new.creator_id) then
    raise exception 'This has been invoiced, so it can''t be sent back. Send the invoice back first.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- A dropped creator is settled, not invoiced.
create or replace function public.guard_dropped_invoice()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_dropped(new.campaign_id, new.creator_id) then
    raise exception 'Your work on this campaign has ended, so it can''t be invoiced.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_guard_dropped on invoices;
create trigger invoices_guard_dropped
  before insert on invoices
  for each row execute function public.guard_dropped_invoice();

-- Same function as 0062; a dropped creator counts as paid only when nothing is owed or it is paid.
create or replace function public.campaign_blockers(p_campaign uuid)
returns table (open_offers integer, unpaid_creators integer, unapproved_videos integer)
language sql
stable
security definer
set search_path = public
as $$
  with deals as (
    select t.brief_id, t.creator_id, t.offer_state, public.deal_pieces(t) as pieces
    from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = p_campaign
  ),
  creators_on as (
    select distinct creator_id from deals where offer_state = 'accepted'
  )
  select
    (select count(*)::int from deals where offer_state in ('offered', 'countered')),
    (select count(*)::int from creators_on co
      where not exists (select 1 from invoices i where i.campaign_id = p_campaign and i.creator_id = co.creator_id and i.status = 'paid')
        and not exists (
          select 1 from campaign_creators cc
          where cc.campaign_id = p_campaign and cc.creator_id = co.creator_id and cc.dropped_at is not null
            and (cc.settlement_amount = 0 or cc.settlement_paid_on is not null))),
    (select coalesce(sum(greatest(d.pieces - (
        select count(*) from deliverables v
        where v.brief_id = d.brief_id and v.creator_id = d.creator_id and v.type = 'video' and v.status = 'approved'), 0)), 0)::int
      from deals d where d.offer_state = 'accepted'
        and not exists (select 1 from campaign_creators cc where cc.campaign_id = p_campaign and cc.creator_id = d.creator_id and cc.dropped_at is not null));
$$;

-- Same view as 0062; dropped creators are out of every count, and what is out
-- in open offers is a column of its own (added at the end).
create or replace view campaign_stats as
with live as (
  select b.campaign_id, t.brief_id, t.creator_id, t.offer_state, public.deal_pieces(t) as pieces, public.deal_total(t) as total
  from brief_creator_tracking t join briefs b on b.id = t.brief_id
  where not exists (select 1 from campaign_creators cc where cc.campaign_id = b.campaign_id and cc.creator_id = t.creator_id and cc.dropped_at is not null)
)
select
  c.id as campaign_id,
  (select count(*) from briefs b where b.campaign_id = c.id)::int as briefs,
  (select coalesce(sum(greatest(
      coalesce(b.videos_wanted, b.creators_needed * (case when b.statics_needed is null then coalesce(b.videos_needed, 1) else coalesce(b.videos_needed, 0) + b.statics_needed end), 0),
      (select coalesce(sum(l.pieces), 0) from live l where l.brief_id = b.id and l.offer_state = 'accepted'))), 0)
    from briefs b where b.campaign_id = c.id)::int as videos_needed,
  (select coalesce(sum(l.pieces), 0) from live l where l.campaign_id = c.id and l.offer_state = 'accepted')::int as videos_placed,
  (select count(*) from deliverables d join briefs b on b.id = d.brief_id
    where b.campaign_id = c.id and d.type = 'video' and d.status = 'approved'
      and not exists (select 1 from campaign_creators cc where cc.campaign_id = c.id and cc.creator_id = d.creator_id and cc.dropped_at is not null))::int as videos_approved,
  (select count(distinct l.creator_id) from live l where l.campaign_id = c.id and l.offer_state = 'accepted')::int as creators,
  (select count(*) from live l where l.campaign_id = c.id and l.offer_state in ('offered', 'countered'))::int as open_offers,
  (select coalesce(sum(l.total), 0) from live l where l.campaign_id = c.id and l.offer_state = 'accepted')::bigint as committed,
  (select count(*) from invoices i where i.campaign_id = c.id and i.status = 'paid')::int as creators_paid,
  (select coalesce(sum(i.total), 0) from invoices i where i.campaign_id = c.id and i.status = 'paid')::bigint as paid_amount,
  (select coalesce(sum(l.total), 0) from live l where l.campaign_id = c.id and l.offer_state in ('offered', 'countered'))::bigint as offered
from campaigns c;
revoke all on campaign_stats from anon, authenticated;

commit;

-- Check after (read only): briefs with more agreed creators than they ask for. Each is an
-- older brief: raise its number of creators.
-- select b.title, b.creators_needed, count(*) from briefs b, lateral public.brief_slot_holders(b.id) h
--   where h.agreed group by b.id, b.title, b.creators_needed having count(*) > b.creators_needed;
