-- ============================================================================
-- Go-live rules (30 Nov 2026). Run this BEFORE deploying the code that goes
-- with it. Safe to run twice. No row is changed or deleted, except that
-- people still waiting on a brief of a finished campaign are turned down.
--
-- 1. Dates. A brief can't be due after its campaign, and a campaign's date
--    can't move before one of its briefs. Until now each was checked alone,
--    so a campaign due on the 1st accepted a brief due on the 3rd.
--
-- 2. Static posts. A brief, an offer and a deal can ask for statics as well as
--    videos, each with its own fee. A static is submitted, reviewed and paid
--    for exactly like a video: it uses the same deliverables rows, in slots
--    21 to 40 (slot 21 is Static 1). Slots 1 to 20 stay videos.
--
-- 3. What a creator owes is their deal, not the brief. The upload boxes
--    followed the brief's "videos per creator": someone who agreed to 3 videos
--    on a 2-video brief could never send the third, never invoice, and the
--    campaign could never be completed.
--
-- 4. The deal has a state machine. An agreed deal could be withdrawn, and a
--    plain save on a creator's row (products, note) silently created an agreed
--    deal with no fee, because "accepted" was the column's default.
--
-- 5. Money can't move under an invoice. Work agreed after a creator invoiced a
--    campaign could never be invoiced, yet the campaign counted them as paid.
--    Approved work could be sent back after it was invoiced.
--
-- 6. An invoice is for what was agreed, and a payment is for the invoice.
--
-- 7. Find work only takes applications for work that can still happen, and
--    nobody is left waiting on a finished campaign.
-- ============================================================================

begin;

-- The SQL editor is neither admin nor the app: the updates below run as the
-- service role, for this transaction only, so the existing guards allow them.
select set_config('request.jwt.claim.role', 'service_role', true);

create or replace function public.today_ist()
returns date
language sql
stable
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ---------------------------------------------------------------------------
-- 2. Statics
-- ---------------------------------------------------------------------------
alter table briefs add column if not exists statics_needed integer check (statics_needed is null or statics_needed between 1 and 20);
-- Signed-in people read briefs column by column (migration 0046).
grant select (statics_needed) on briefs to authenticated;

alter table brief_creator_tracking
  add column if not exists statics integer not null default 0 check (statics between 0 and 20),
  add column if not exists rate_per_static integer check (rate_per_static between 0 and 10000000);
alter table deal_offers
  add column if not exists statics integer not null default 0 check (statics between 0 and 20),
  add column if not exists fee_per_static integer not null default 0 check (fee_per_static between 0 and 10000000);

-- Same function as 0049, with statics in what a brand can't change once BCN has accepted.
create or replace function public.guard_brief_brand_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.brand_id is distinct from old.brand_id
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at
    or new.shared_at is distinct from old.shared_at
    or new.origin is distinct from old.origin
    or new.open_for_applications is distinct from old.open_for_applications
    or new.owner_email is distinct from old.owner_email
    or new.returned_at is distinct from old.returned_at
    or new.return_note is distinct from old.return_note
  then
    raise exception 'a brand can only edit a brief''s title and message';
  end if;

  -- The only status move a brand makes: sending its draft to BCN.
  if new.review_status is distinct from old.review_status
    and not (old.review_status = 'draft' and new.review_status = 'pending')
  then
    raise exception 'a brand can only send its draft to BCN';
  end if;

  -- What the brand asked for is fixed once BCN has accepted the brief.
  if old.review_status not in ('draft', 'pending') and (
    new.deliverables is distinct from old.deliverables
    or new.creators_needed is distinct from old.creators_needed
    or new.videos_needed is distinct from old.videos_needed
    or new.statics_needed is distinct from old.statics_needed
    or new.max_budget is distinct from old.max_budget
    or new.estimated_pay is distinct from old.estimated_pay
    or new.content_format is distinct from old.content_format
    or new.deadline is distinct from old.deadline
    or new.required_platform is distinct from old.required_platform
    or new.product_needed is distinct from old.product_needed
    or new.product_details is distinct from old.product_details
    or new.product_units is distinct from old.product_units
    or new.product_return is distinct from old.product_return
    or new.reference_links is distinct from old.reference_links
  ) then
    raise exception 'BCN has accepted this brief, so ask BCN to change what it asks for';
  end if;

  return new;
end;
$$;

-- A deal can be all statics, but never nothing.
alter table brief_creator_tracking drop constraint if exists brief_creator_tracking_videos_check;
alter table brief_creator_tracking add constraint brief_creator_tracking_videos_check check (videos between 0 and 20);
alter table brief_creator_tracking drop constraint if exists brief_creator_tracking_some_work;
alter table brief_creator_tracking add constraint brief_creator_tracking_some_work check (coalesce(videos, 1) + statics >= 1);
alter table deal_offers drop constraint if exists deal_offers_videos_check;
alter table deal_offers add constraint deal_offers_videos_check check (videos between 0 and 20);
alter table deal_offers drop constraint if exists deal_offers_some_work;
alter table deal_offers add constraint deal_offers_some_work check (videos + statics >= 1);

alter table deliverables drop constraint if exists deliverables_slot_check;
alter table deliverables add constraint deliverables_slot_check check (slot between 1 and 40);

-- ---------------------------------------------------------------------------
-- 1. Dates (and 7: when a brief can be open)
-- ---------------------------------------------------------------------------
create or replace function public.guard_brief_dates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  c campaigns%rowtype;
  v_alone boolean;
begin
  select * into c from campaigns where id = new.campaign_id;

  if tg_op = 'INSERT' and c.status in ('completed', 'cancelled') then
    raise exception 'This campaign is closed, so a brief can''t be added to it.' using errcode = 'check_violation';
  end if;

  if new.deadline is not null
     and (tg_op = 'INSERT' or new.deadline is distinct from old.deadline or new.campaign_id is distinct from old.campaign_id) then
    -- A brand's own request that BCN hasn't accepted: its campaign was made
    -- for it, so the campaign's date follows (see follow_brief_deadline).
    v_alone := c.status in ('draft', 'requested')
      and not exists (select 1 from briefs b where b.campaign_id = new.campaign_id and b.id <> new.id);
    if not v_alone then
      if c.due_on is not null and new.deadline > c.due_on then
        raise exception 'The campaign is due on %, so a brief in it can''t be due later.', to_char(c.due_on, 'FMDD Mon YYYY') using errcode = 'check_violation';
      end if;
      if c.starts_on is not null and new.deadline < c.starts_on then
        raise exception 'The campaign starts on %, so a brief in it can''t be due earlier.', to_char(c.starts_on, 'FMDD Mon YYYY') using errcode = 'check_violation';
      end if;
    end if;
  end if;

  if new.open_for_applications and (tg_op = 'INSERT' or not old.open_for_applications) then
    if c.status is distinct from 'live' then
      raise exception 'A brief can only be opened on a live campaign.' using errcode = 'check_violation';
    end if;
    if new.review_status is distinct from 'approved' then
      raise exception 'Accept this brief before opening it to creators.' using errcode = 'check_violation';
    end if;
    if new.deadline is not null and new.deadline < public.today_ist() then
      raise exception 'This brief''s deadline has passed. Change it before opening the brief.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- Named to run after briefs_ensure_campaign, which fills campaign_id in.
drop trigger if exists briefs_guard_dates on briefs;
create trigger briefs_guard_dates
  before insert or update of deadline, campaign_id, open_for_applications, review_status on briefs
  for each row execute function public.guard_brief_dates();

create or replace function public.follow_brief_deadline()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update campaigns c set due_on = new.deadline
  where c.id = new.campaign_id and c.status in ('draft', 'requested') and c.due_on is distinct from new.deadline
    and not exists (select 1 from briefs b where b.campaign_id = c.id and b.id <> new.id);
  return new;
end;
$$;

drop trigger if exists briefs_follow_deadline on briefs;
create trigger briefs_follow_deadline
  after update of deadline on briefs
  for each row when (new.deadline is distinct from old.deadline)
  execute function public.follow_brief_deadline();

create or replace function public.guard_campaign_dates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_deadline date;
begin
  if new.starts_on is not null and new.due_on is not null and new.due_on < new.starts_on then
    raise exception 'A campaign can''t be due before it starts.' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.due_on is not null and new.due_on is distinct from old.due_on then
    select title, deadline into v_title, v_deadline from briefs
      where campaign_id = new.id and deadline > new.due_on order by deadline desc limit 1;
    if found then
      raise exception '"%" is due on %. Move that brief''s deadline first.', v_title, to_char(v_deadline, 'FMDD Mon YYYY') using errcode = 'check_violation';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.status in ('completed', 'cancelled') and new.status = old.status
     and (new.name, new.due_on, new.starts_on) is distinct from (old.name, old.due_on, old.starts_on) then
    raise exception 'This campaign is closed, so it can''t be edited.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists campaigns_guard_dates on campaigns;
create trigger campaigns_guard_dates
  before insert or update on campaigns
  for each row execute function public.guard_campaign_dates();

-- A creator's own due date sits inside the campaign's, while that is still ahead.
create or replace function public.guard_creator_due_date()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due date;
begin
  if new.video_due_date is null or new.video_due_date is not distinct from old.video_due_date then
    return new;
  end if;
  select c.due_on into v_due from briefs b join campaigns c on c.id = b.campaign_id where b.id = new.brief_id;
  if v_due is not null and v_due >= public.today_ist() and new.video_due_date > v_due then
    raise exception 'The campaign is due on %, so a creator can''t be due later.', to_char(v_due, 'FMDD Mon YYYY') using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creators_guard_due_date on brief_creators;
create trigger brief_creators_guard_due_date
  before update of video_due_date on brief_creators
  for each row execute function public.guard_creator_due_date();

-- ---------------------------------------------------------------------------
-- 4 and 5. The deal
-- ---------------------------------------------------------------------------
-- Nothing becomes an agreed deal by being saved: the state is always written.
alter table brief_creator_tracking alter column offer_state drop default;

create or replace function public.has_live_invoice(p_campaign uuid, p_creator uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from invoices i where i.campaign_id = p_campaign and i.creator_id = p_creator and i.status in ('sent', 'approved', 'paid'));
$$;
revoke all on function public.has_live_invoice(uuid, uuid) from public, anon, authenticated;
grant execute on function public.has_live_invoice(uuid, uuid) to service_role;

create or replace function public.guard_deal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign uuid;
begin
  select campaign_id into v_campaign from briefs where id = new.brief_id;

  if tg_op = 'INSERT' then
    if new.offer_state = 'offered' and public.has_live_invoice(v_campaign, new.creator_id) then
      raise exception 'This creator has already invoiced this campaign, so new work can''t be added to it. Use a new campaign.' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if new.offer_state is distinct from old.offer_state then
    if old.offer_state = 'accepted' then
      raise exception 'This creator has agreed to the work, so the deal can''t be changed to %.', new.offer_state using errcode = 'check_violation';
    end if;
    if not (
      (old.offer_state in ('offered', 'countered') and new.offer_state in ('offered', 'countered', 'accepted', 'declined', 'withdrawn', 'expired'))
      or (old.offer_state in ('declined', 'withdrawn', 'expired') and new.offer_state = 'offered')
    ) then
      raise exception 'A % offer can''t be changed to %.', old.offer_state, new.offer_state using errcode = 'check_violation';
    end if;
    if new.offer_state in ('offered', 'accepted') and public.has_live_invoice(v_campaign, new.creator_id) then
      raise exception 'This creator has already invoiced this campaign, so new work can''t be added to it. Use a new campaign.' using errcode = 'check_violation';
    end if;
  end if;

  if old.offer_state = 'accepted'
     and (new.videos, new.rate_per_video, new.statics, new.rate_per_static) is distinct from (old.videos, old.rate_per_video, old.statics, old.rate_per_static)
     and public.has_live_invoice(v_campaign, new.creator_id) then
    raise exception 'This creator has an invoice for the campaign, so the fee is fixed. Send the invoice back first.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creator_tracking_guard_deal on brief_creator_tracking;
create trigger brief_creator_tracking_guard_deal
  before insert or update on brief_creator_tracking
  for each row execute function public.guard_deal();

-- Accepting copies the statics too (same function as 0060, two more columns).
create or replace function public.accept_deal(p_brief uuid, p_creator uuid, p_offer uuid, p_withdraw uuid, p_actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state text;
  v_offer deal_offers%rowtype;
  v_campaign uuid;
  v_status text;
  v_now timestamptz := now();
begin
  select offer_state into v_state from brief_creator_tracking where brief_id = p_brief and creator_id = p_creator for update;
  if v_state is null or v_state not in ('offered', 'countered') then
    raise exception 'This offer is no longer open.' using errcode = 'check_violation';
  end if;

  select * into v_offer from deal_offers where id = p_offer and brief_id = p_brief and creator_id = p_creator and (outcome is null or (p_withdraw is not null and outcome = 'countered'));
  if not found then
    raise exception 'That offer is no longer open.' using errcode = 'check_violation';
  end if;
  if (v_offer.videos > 0 and v_offer.fee_per_video < 1) or (v_offer.statics > 0 and v_offer.fee_per_static < 1) then
    raise exception 'That offer has no fee on it.' using errcode = 'check_violation';
  end if;

  select campaign_id into v_campaign from briefs where id = p_brief;
  select status into v_status from campaigns where id = v_campaign;
  if v_status = 'paused' then
    raise exception 'This campaign is on hold. BCN will tell you when it carries on.' using errcode = 'check_violation';
  elsif v_status is distinct from 'live' then
    raise exception 'This campaign has ended.' using errcode = 'check_violation';
  end if;

  if p_withdraw is not null then
    update deal_offers set outcome = 'withdrawn', decided_at = v_now where id = p_withdraw and brief_id = p_brief and creator_id = p_creator and outcome is null;
  end if;
  update deal_offers set outcome = 'accepted', decided_at = v_now where id = p_offer;

  update brief_creator_tracking
    set offer_state = 'accepted', rate_per_video = v_offer.fee_per_video, videos = v_offer.videos,
        rate_per_static = v_offer.fee_per_static, statics = v_offer.statics,
        accepted_at = v_now, updated_at = v_now, updated_by = p_actor
    where brief_id = p_brief and creator_id = p_creator;

  insert into brief_creators (brief_id, creator_id, decision, decided_at, commercials_agreed_at)
  values (p_brief, p_creator, 'accepted', v_now, v_now)
  on conflict (brief_id, creator_id) do update set
    decision = 'accepted',
    decided_at = coalesce(brief_creators.decided_at, v_now),
    commercials_agreed_at = coalesce(brief_creators.commercials_agreed_at, v_now);

  insert into campaign_creators (campaign_id, creator_id) values (v_campaign, p_creator) on conflict do nothing;
end;
$$;
revoke all on function public.accept_deal(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.accept_deal(uuid, uuid, uuid, uuid, text) to service_role;

-- What a deal is worth, and how many pieces it is. One definition, used below.
create or replace function public.deal_total(t brief_creator_tracking)
returns bigint
language sql
immutable
as $$ select coalesce(t.videos, 1)::bigint * coalesce(t.rate_per_video, 0) + t.statics::bigint * coalesce(t.rate_per_static, 0) $$;

create or replace function public.deal_pieces(t brief_creator_tracking)
returns integer
language sql
immutable
as $$ select coalesce(t.videos, 1) + t.statics $$;

-- The older per-brief figure mirrors the deal (0061), statics included.
create or replace function public.sync_commercial_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := current_setting('request.jwt.claim.role', true);
begin
  if new.offer_state = 'accepted' and public.deal_total(new) > 0 then
    perform set_config('request.jwt.claim.role', 'service_role', true);
    update brief_creators
      set commercial_rate = public.deal_total(new)::text
      where brief_id = new.brief_id and creator_id = new.creator_id
        and commercial_rate is distinct from public.deal_total(new)::text;
    perform set_config('request.jwt.claim.role', coalesce(v_role, ''), true);
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creator_tracking_sync_rate on brief_creator_tracking;
create trigger brief_creator_tracking_sync_rate
  after insert or update of rate_per_video, videos, rate_per_static, statics, offer_state on brief_creator_tracking
  for each row execute function public.sync_commercial_rate();

-- ---------------------------------------------------------------------------
-- 3 and 5. The work
-- ---------------------------------------------------------------------------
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

drop trigger if exists deliverables_guard_deal on deliverables;
create trigger deliverables_guard_deal
  before insert or update on deliverables
  for each row execute function public.guard_deliverable_deal();

create or replace function public.creator_can_invoice(p_campaign uuid, p_creator uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1 from brief_creator_tracking t join briefs b on b.id = t.brief_id
      where b.campaign_id = p_campaign and t.creator_id = p_creator and t.offer_state = 'accepted'
    )
    and not exists (
      select 1
      from brief_creator_tracking t
      join briefs b on b.id = t.brief_id
      where b.campaign_id = p_campaign
        and t.creator_id = p_creator
        and t.offer_state = 'accepted'
        and (
          (select count(*) from deliverables d
           where d.brief_id = t.brief_id and d.creator_id = t.creator_id and d.type = 'video' and d.status = 'approved'
          ) < public.deal_pieces(t)
          -- A deal with no fee would make an invoice for nothing.
          or (coalesce(t.videos, 1) > 0 and coalesce(t.rate_per_video, 0) = 0)
          or (t.statics > 0 and coalesce(t.rate_per_static, 0) = 0)
        )
    )
    and exists (
      select 1 from campaign_creators cc
      where cc.campaign_id = p_campaign and cc.creator_id = p_creator and cc.signed_at is not null
    )
    and exists (
      select 1 from creator_payout_details p
      where p.creator_id = p_creator
        and p.legal_name is not null and p.pan_number is not null
        and p.account_number is not null and p.ifsc is not null
        and p.billing_address_line1 is not null and p.billing_city is not null and p.billing_pincode is not null
    );
$$;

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
        and not exists (select 1 from campaign_creators cc where cc.campaign_id = p_campaign and cc.creator_id = co.creator_id and cc.dropped_at is not null and cc.settlement_amount is not null)),
    (select coalesce(sum(greatest(d.pieces - (
        select count(*) from deliverables v
        where v.brief_id = d.brief_id and v.creator_id = d.creator_id and v.type = 'video' and v.status = 'approved'), 0)), 0)::int
      from deals d where d.offer_state = 'accepted'
        and not exists (select 1 from campaign_creators cc where cc.campaign_id = p_campaign and cc.creator_id = d.creator_id and cc.dropped_at is not null));
$$;

-- Campaign totals. The "videos" columns count every piece, statics included.
-- What a campaign needs is what its briefs ask for (creators x pieces each),
-- or what has been placed when that is more. It used to read a column nothing
-- filled in, so a new campaign said "0 of 0 approved".
create or replace view campaign_stats as
select
  c.id as campaign_id,
  (select count(*) from briefs b where b.campaign_id = c.id)::int as briefs,
  (select coalesce(sum(greatest(
      coalesce(b.videos_wanted, b.creators_needed * (case when b.statics_needed is null then coalesce(b.videos_needed, 1) else coalesce(b.videos_needed, 0) + b.statics_needed end), 0),
      (select coalesce(sum(public.deal_pieces(t)), 0) from brief_creator_tracking t where t.brief_id = b.id and t.offer_state = 'accepted'))), 0)
    from briefs b where b.campaign_id = c.id)::int as videos_needed,
  (select coalesce(sum(public.deal_pieces(t)), 0) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::int as videos_placed,
  (select count(*) from deliverables d join briefs b on b.id = d.brief_id
    where b.campaign_id = c.id and d.type = 'video' and d.status = 'approved')::int as videos_approved,
  (select count(distinct t.creator_id) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::int as creators,
  (select count(*) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state in ('offered', 'countered'))::int as open_offers,
  (select coalesce(sum(public.deal_total(t)), 0) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::bigint as committed,
  (select count(*) from invoices i where i.campaign_id = c.id and i.status = 'paid')::int as creators_paid,
  (select coalesce(sum(i.total), 0) from invoices i where i.campaign_id = c.id and i.status = 'paid')::bigint as paid_amount
from campaigns c;
revoke all on campaign_stats from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Invoices and payments
-- ---------------------------------------------------------------------------
create or replace function public.guard_invoice_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agreed bigint;
begin
  if not public.creator_can_invoice(new.campaign_id, new.creator_id) then
    raise exception 'Not ready to invoice: everything must be approved, the fee set, the agreement signed, and PAN, address and bank details on file.'
      using errcode = 'check_violation';
  end if;
  select coalesce(sum(public.deal_total(t)), 0) into v_agreed
  from brief_creator_tracking t join briefs b on b.id = t.brief_id
  where b.campaign_id = new.campaign_id and t.creator_id = new.creator_id and t.offer_state = 'accepted';
  if new.subtotal <> v_agreed then
    raise exception 'The invoice is for % but % was agreed.', new.subtotal, v_agreed using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function public.apply_payment()
returns trigger
language plpgsql
as $$
declare
  inv invoices%rowtype;
begin
  select * into inv from invoices where id = new.invoice_id for update;
  if inv.status not in ('sent', 'approved') then
    raise exception 'This invoice is %, so it can''t be paid.', inv.status using errcode = 'check_violation';
  end if;
  if new.amount <> inv.total then
    raise exception 'The payment is % but the invoice is for %.', new.amount, inv.total using errcode = 'check_violation';
  end if;
  if new.paid_on > public.today_ist() then
    raise exception 'The payment date can''t be in the future.' using errcode = 'check_violation';
  end if;
  if new.status = 'paid' then
    update invoices set status = 'paid', decided_at = now(), decided_by = new.recorded_by where id = new.invoice_id;
  end if;
  return new;
end;
$$;

-- A paid invoice stays paid, and what it says doesn't change.
create or replace function public.guard_invoice_update()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'paid' and new.status <> 'paid' then
    raise exception 'A paid invoice can''t be changed.' using errcode = 'check_violation';
  end if;
  if (new.subtotal, new.gst_amount, new.total, new.creator_id, new.campaign_id) is distinct from (old.subtotal, old.gst_amount, old.total, old.creator_id, old.campaign_id) then
    raise exception 'An invoice''s amount can''t be changed. Send it back instead.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_guard_update on invoices;
create trigger invoices_guard_update
  before update on invoices
  for each row execute function public.guard_invoice_update();

-- ---------------------------------------------------------------------------
-- 7. Applications
-- ---------------------------------------------------------------------------
create or replace function public.guard_application()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
begin
  select br.open_for_applications, br.deadline, c.status into b
  from briefs br join campaigns c on c.id = br.campaign_id where br.id = new.brief_id;
  if not found or not b.open_for_applications or b.status <> 'live' or (b.deadline is not null and b.deadline < public.today_ist()) then
    raise exception 'This brief is no longer open to apply.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from brief_creator_tracking t where t.brief_id = new.brief_id and t.creator_id = new.creator_id and t.offer_state in ('offered', 'countered', 'accepted')) then
    raise exception 'There is already an offer on this brief.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists brief_applications_guard on brief_applications;
create trigger brief_applications_guard
  before insert on brief_applications
  for each row execute function public.guard_application();

-- A finished campaign closes its briefs and answers whoever was still waiting.
create or replace function public.close_campaign_briefs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update briefs set open_for_applications = false where campaign_id = new.id and open_for_applications;
  update brief_applications set status = 'declined', decided_at = now()
    where status = 'pending' and brief_id in (select id from briefs where campaign_id = new.id);
  return new;
end;
$$;

drop trigger if exists campaigns_close_briefs on campaigns;
create trigger campaigns_close_briefs
  after update of status on campaigns
  for each row when (new.status in ('completed', 'cancelled') and old.status is distinct from new.status)
  execute function public.close_campaign_briefs();

update briefs set open_for_applications = false
  where open_for_applications and campaign_id in (select id from campaigns where status in ('completed', 'cancelled'));
update brief_applications set status = 'declined', decided_at = now()
  where status = 'pending' and brief_id in (select b.id from briefs b join campaigns c on c.id = b.campaign_id where c.status in ('completed', 'cancelled'));

select set_config('request.jwt.claim.role', '', true);
commit;

-- ---------------------------------------------------------------------------
-- Checks to run after (read only). Each should return no rows; anything it
-- does return is an old record to fix by hand in the portal.
-- ---------------------------------------------------------------------------
-- Briefs already due after their campaign:
-- select b.title, b.deadline, c.name, c.due_on from briefs b join campaigns c on c.id = b.campaign_id where b.deadline > c.due_on and c.status in ('live', 'paused');
-- Agreed deals with no fee:
-- select b.title, t.creator_id from brief_creator_tracking t join briefs b on b.id = t.brief_id where t.offer_state = 'accepted' and public.deal_total(t) = 0;
-- Deals agreed after the creator had already invoiced that campaign:
-- select b.title, t.creator_id, t.accepted_at, i.number from brief_creator_tracking t join briefs b on b.id = t.brief_id
--   join invoices i on i.campaign_id = b.campaign_id and i.creator_id = t.creator_id and i.status in ('sent', 'approved', 'paid')
--   where t.offer_state = 'accepted' and t.accepted_at > i.sent_at;
-- Briefs open to apply past their deadline:
-- select title, deadline from briefs where open_for_applications and deadline < public.today_ist();
