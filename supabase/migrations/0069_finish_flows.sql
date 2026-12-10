-- ============================================================================
-- 0069: the rest of docs/BCN_PROTOTYPE_PROMPT.md that belongs in the database.
-- NOT APPLIED by the author. Review, apply to staging first, then live.
-- Additive and safe to run twice. Run after 0068.
--
--  1. The three money lines travel with the deal (ad rights and posting, not
--     only the content fee), plus the amount of any paid revision.
--  2. Script approval: when the brief's switch is on, a script goes to the
--     brand first and the creator cannot see or shoot it until the brand says yes.
--  3. Creator approval: when that switch is on, no offer without the brand's yes.
--     A brand turning a creator down gives a reason.
--  4. Rounds of changes: a creator cannot grant themselves one; a paid
--     revision after approval is its own, paid, round.
--  5. Pause: resuming moves every date by the days on hold.
--  6. Cancel midway: each creator is settled, then the campaign is cancelled.
--  7. Product late, lost or damaged; extra days for one creator; product to
--     return after a drop.
--  8. Ad rights extensions: proposed by BCN, agreed by the creator, then paid.
--  9. Only an agreement BCN has checked counts as signed (fixes 0057 and 0068).
--
-- Reverse (before data depends on it):
--   drop table ad_rights_extensions;
--   drop function brand_answer_script, open_paid_revision, resume_campaign,
--     cancel_campaign_with_settlement;
--   drop trigger deliverables_script_release, deliverables_pin_rounds on deliverables;
--   drop trigger brief_creator_tracking_guard_brand_ok on brief_creator_tracking;
--   drop trigger brief_approvals_decline_reason on brief_approvals;
--   then re-run the function and policy definitions from 0062, 0063, 0066 and
--   0068 for: sync_campaign_agreement (0057), guard_video_unlock, deal_total,
--   accept_deal, accept_application, creator_has_script,
--   guard_revision_limit, guard_campaign_completion (0060), the policy
--   "creator reads own deliverables" (0009) and system_health_checks.
--   New columns can stay: nothing older reads them.
-- ============================================================================

begin;

select set_config('request.jwt.claim.role', 'service_role', true);

-- ---------------------------------------------------------------------------
-- 1. The three money lines on a deal
-- ---------------------------------------------------------------------------
alter table brief_creator_tracking
  add column if not exists ad_rights_months smallint check (ad_rights_months in (1, 3, 6, 12)),
  add column if not exists ad_rights_fee integer not null default 0 check (ad_rights_fee between 0 and 10000000),
  add column if not exists posting_fee integer not null default 0 check (posting_fee between 0 and 10000000),
  add column if not exists extra_fee integer not null default 0 check (extra_fee between 0 and 10000000);
alter table deal_offers
  add column if not exists ad_rights_months smallint check (ad_rights_months in (1, 3, 6, 12)),
  add column if not exists ad_rights_fee integer not null default 0 check (ad_rights_fee between 0 and 10000000),
  add column if not exists posting_fee integer not null default 0 check (posting_fee between 0 and 10000000);

create or replace function public.deal_total(t brief_creator_tracking)
returns bigint
language sql
immutable
as $$
  select coalesce(t.videos, 1)::bigint * coalesce(t.rate_per_video, 0)
       + t.statics::bigint * coalesce(t.rate_per_static, 0)
       + t.ad_rights_fee + t.posting_fee + t.extra_fee
$$;

drop trigger if exists brief_creator_tracking_sync_rate on brief_creator_tracking;
create trigger brief_creator_tracking_sync_rate
  after insert or update of rate_per_video, videos, rate_per_static, statics, offer_state, ad_rights_fee, posting_fee, extra_fee on brief_creator_tracking
  for each row execute function public.sync_commercial_rate();

-- Accepting copies every line of the offer (0062's function, three more columns).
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
        ad_rights_months = v_offer.ad_rights_months, ad_rights_fee = v_offer.ad_rights_fee, posting_fee = v_offer.posting_fee,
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

-- Accepting an application, with the ad rights and posting lines of its price.
drop function if exists public.accept_application(uuid, integer, integer, integer, integer, text);
create or replace function public.accept_application(
  p_application uuid, p_videos integer, p_fee_video integer, p_statics integer, p_fee_static integer, p_actor text,
  p_ad_months integer default null, p_ad_fee integer default 0, p_posting integer default 0)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a brief_applications%rowtype;
  br briefs%rowtype;
  v_price integer;
  v_total bigint;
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
  v_total := p_videos::bigint * coalesce(p_fee_video, 0) + p_statics::bigint * coalesce(p_fee_static, 0) + coalesce(p_ad_fee, 0) + coalesce(p_posting, 0);
  if v_total <> v_price then
    raise exception 'That adds up to %, not the % they asked for. Send it as an offer instead.', v_total, v_price using errcode = 'check_violation';
  end if;
  v_theirs := a.suggested_fee is not null and length(trim(coalesce(a.fee_reason, ''))) >= 10;

  insert into brief_creators (brief_id, creator_id) values (a.brief_id, a.creator_id) on conflict do nothing;
  insert into brief_creator_tracking (brief_id, creator_id, videos, rate_per_video, statics, rate_per_static, ad_rights_months, ad_rights_fee, posting_fee, offer_state, offer_final, offer_sent_at, offer_expires_at, accepted_at, updated_by, updated_at)
  values (a.brief_id, a.creator_id, p_videos, case when p_videos > 0 then p_fee_video else 0 end, p_statics, case when p_statics > 0 then p_fee_static end, p_ad_months, coalesce(p_ad_fee, 0), coalesce(p_posting, 0), 'offered', false, now(), now() + interval '48 hours', null, p_actor, now())
  on conflict (brief_id, creator_id) do update set
    videos = excluded.videos, rate_per_video = excluded.rate_per_video, statics = excluded.statics, rate_per_static = excluded.rate_per_static,
    ad_rights_months = excluded.ad_rights_months, ad_rights_fee = excluded.ad_rights_fee, posting_fee = excluded.posting_fee,
    offer_state = 'offered', offer_final = false, offer_sent_at = now(), offer_expires_at = excluded.offer_expires_at, accepted_at = null, updated_by = p_actor, updated_at = now();
  update deal_offers set outcome = 'superseded', decided_at = now() where brief_id = a.brief_id and creator_id = a.creator_id and outcome is null;
  insert into deal_offers (brief_id, creator_id, from_party, videos, fee_per_video, statics, fee_per_static, ad_rights_months, ad_rights_fee, posting_fee, reason, created_by)
  values (a.brief_id, a.creator_id, case when v_theirs then 'creator' else 'bcn' end, p_videos, case when p_videos > 0 then p_fee_video else 0 end, p_statics, case when p_statics > 0 then p_fee_static else 0 end, p_ad_months, coalesce(p_ad_fee, 0), coalesce(p_posting, 0), case when v_theirs then a.fee_reason end, p_actor)
  returning id into v_offer;

  perform public.accept_deal(a.brief_id, a.creator_id, v_offer, null, p_actor);
  update brief_applications set status = 'shortlisted', decided_at = now() where id = p_application;
end;
$$;
revoke all on function public.accept_application(uuid, integer, integer, integer, integer, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.accept_application(uuid, integer, integer, integer, integer, text, integer, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Script approval by the brand
-- ---------------------------------------------------------------------------
drop policy if exists "creator reads own deliverables" on deliverables;
create policy "creator reads own deliverables"
  on deliverables for select
  using (
    (type <> 'script' or status = 'approved')
    and exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = (select auth.uid()))
  );

create or replace function public.creator_has_script(p_brief_id uuid, p_creator_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from deliverables
    where deliverables.brief_id = p_brief_id
      and deliverables.creator_id = p_creator_id
      and deliverables.type = 'script'
      and deliverables.status = 'approved'
  );
$$;

create or replace function public.guard_script_release()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gate boolean;
begin
  if new.type <> 'script' then
    return new;
  end if;
  select approve_scripts into v_gate from brief_plan where brief_id = new.brief_id;
  if not coalesce(v_gate, false) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending_brand' then
      raise exception 'The brand approves scripts on this brief, so it goes to the brand first.' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.content is distinct from old.content and new.status <> 'pending_brand' then
    raise exception 'A changed script goes back to the brand.' using errcode = 'check_violation';
  end if;
  if new.status = 'approved' and old.status <> 'approved'
     and (old.status <> 'pending_brand' or new.brand_decided_at is null or new.brand_decided_at is not distinct from old.brand_decided_at) then
    raise exception 'Only the brand can approve this script.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_script_release() from public, anon, authenticated;

drop trigger if exists deliverables_script_release on deliverables;
create trigger deliverables_script_release
  before insert or update on deliverables
  for each row execute function public.guard_script_release();

-- The brand's yes or no. The server calls it after working out which brand is signed in.
create or replace function public.brand_answer_script(p_deliverable uuid, p_brand uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  d deliverables%rowtype;
begin
  select dl.* into d from deliverables dl
    join briefs b on b.id = dl.brief_id
    join brands br on br.id = b.brand_id
    where dl.id = p_deliverable and dl.type = 'script' and b.brand_id = p_brand and br.status = 'active'
    for update of dl;
  if not found then
    raise exception 'That script is no longer there.' using errcode = 'check_violation';
  end if;
  if d.status <> 'pending_brand' then
    raise exception 'This script was already answered.' using errcode = 'check_violation';
  end if;
  if p_approve then
    update deliverables set status = 'approved', rejected_by = null, feedback = null, brand_decided_at = clock_timestamp() where id = d.id;
  else
    if length(trim(coalesce(p_note, ''))) < 3 then
      raise exception 'Say what should change.' using errcode = 'check_violation';
    end if;
    update deliverables set status = 'rejected', rejected_by = 'brand', feedback = left(trim(p_note), 2000), brand_decided_at = clock_timestamp() where id = d.id;
  end if;
end;
$$;
revoke all on function public.brand_answer_script(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.brand_answer_script(uuid, uuid, boolean, text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Creator approval by the brand
-- ---------------------------------------------------------------------------
create or replace function public.guard_brand_creator_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if new.offer_state not in ('offered', 'accepted') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.offer_state in ('offered', 'countered', 'accepted') then
    return new;
  end if;
  if not exists (select 1 from brief_plan where brief_id = new.brief_id and approve_creators) then
    return new;
  end if;
  -- An upsert runs the insert trigger even when the row exists and is already under way.
  if tg_op = 'INSERT' and exists (select 1 from brief_creator_tracking t where t.brief_id = new.brief_id and t.creator_id = new.creator_id and t.offer_state in ('offered', 'countered', 'accepted')) then
    return new;
  end if;
  select status into v_status from brief_approvals
    where brief_id = new.brief_id and creator_id = new.creator_id and stage_label = 'Creator'
    order by created_at desc limit 1;
  if v_status is distinct from 'approved' then
    raise exception 'The brand approves creators on this brief. Send them to the brand first.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_brand_creator_approval() from public, anon, authenticated;

drop trigger if exists brief_creator_tracking_guard_brand_ok on brief_creator_tracking;
create trigger brief_creator_tracking_guard_brand_ok
  before insert or update of offer_state on brief_creator_tracking
  for each row execute function public.guard_brand_creator_approval();

create or replace function public.guard_creator_decline_reason()
returns trigger
language plpgsql
as $$
begin
  if new.stage_label = 'Creator' and new.status = 'changes_requested' and old.status is distinct from new.status
     and length(trim(coalesce(new.brand_note, ''))) < 3 then
    raise exception 'Give BCN a short reason.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists brief_approvals_decline_reason on brief_approvals;
create trigger brief_approvals_decline_reason
  before update on brief_approvals
  for each row execute function public.guard_creator_decline_reason();

-- ---------------------------------------------------------------------------
-- 4. Rounds of changes, and a paid revision after approval
-- ---------------------------------------------------------------------------
alter table deliverables add column if not exists paid_revisions smallint not null default 0 check (paid_revisions between 0 and 10);

create or replace function public.pin_deliverable_rounds()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' or auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.extra_round_allowed := false;
    new.paid_revisions := 0;
  else
    new.extra_round_allowed := old.extra_round_allowed;
    new.paid_revisions := old.paid_revisions;
    new.slot := old.slot;
  end if;
  return new;
end;
$$;
revoke all on function public.pin_deliverable_rounds() from public, anon, authenticated;

drop trigger if exists deliverables_pin_rounds on deliverables;
create trigger deliverables_pin_rounds
  before insert or update on deliverables
  for each row execute function public.pin_deliverable_rounds();

-- Round = submissions so far, not counting the paid ones.
create or replace function public.guard_revision_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_round integer;
begin
  if new.type = 'video' and new.status = 'rejected' and old.status is distinct from 'rejected' then
    if new.paid_revisions > old.paid_revisions then
      return new;
    end if;
    v_round := old.revision - old.paid_revisions;
    if v_round >= 4 or (v_round = 3 and not new.extra_round_allowed) then
      raise exception 'Two rounds of changes are used. Allow one more, or drop the creator with part payment.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create or replace function public.open_paid_revision(p_deliverable uuid, p_fee integer, p_note text, p_actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  d deliverables%rowtype;
  v_campaign uuid;
  v_status text;
begin
  select * into d from deliverables where id = p_deliverable and type = 'video' for update;
  if not found or d.status <> 'approved' then
    raise exception 'Only an approved video can be reopened as a paid revision.' using errcode = 'check_violation';
  end if;
  if p_fee is null or p_fee < 1 then
    raise exception 'Set what the revision pays.' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_note, ''))) < 5 then
    raise exception 'Say what to change.' using errcode = 'check_violation';
  end if;
  select b.campaign_id, c.status into v_campaign, v_status from briefs b join campaigns c on c.id = b.campaign_id where b.id = d.brief_id;
  if v_status <> 'live' then
    raise exception 'The campaign is not live.' using errcode = 'check_violation';
  end if;
  if public.is_dropped(v_campaign, d.creator_id) then
    raise exception 'This creator was dropped from the campaign.' using errcode = 'check_violation';
  end if;
  if public.has_live_invoice(v_campaign, d.creator_id) then
    raise exception 'They have invoiced this campaign. Send the invoice back first.' using errcode = 'check_violation';
  end if;
  update brief_creator_tracking set extra_fee = extra_fee + p_fee, updated_at = now(), updated_by = p_actor
    where brief_id = d.brief_id and creator_id = d.creator_id and offer_state = 'accepted';
  if not found then
    raise exception 'There is no agreed work for this creator on this brief.' using errcode = 'check_violation';
  end if;
  update deliverables
    set status = 'rejected', rejected_by = 'admin', feedback = left(trim(p_note), 2000), paid_revisions = paid_revisions + 1, admin_decided_at = now()
    where id = d.id;
  update brief_creators set completed_at = null where brief_id = d.brief_id and creator_id = d.creator_id and payment_completed_at is null;
end;
$$;
revoke all on function public.open_paid_revision(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.open_paid_revision(uuid, integer, text, text) to service_role;

alter table video_comments add column if not exists dismissed_at timestamptz;

-- ---------------------------------------------------------------------------
-- 5. Resuming a paused campaign moves every date by the days on hold
-- ---------------------------------------------------------------------------
create or replace function public.resume_campaign(p_campaign uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_paused timestamptz;
  v_days integer;
  v_held interval;
begin
  select status, paused_at into v_status, v_paused from campaigns where id = p_campaign for update;
  if v_status is distinct from 'paused' then
    raise exception 'This campaign is not paused.' using errcode = 'check_violation';
  end if;
  v_days := greatest(0, public.today_ist() - (coalesce(v_paused, now()) at time zone 'Asia/Kolkata')::date);
  v_held := greatest(interval '0', now() - coalesce(v_paused, now()));

  update campaigns set status = 'live' where id = p_campaign;

  update brief_creator_tracking t set offer_expires_at = t.offer_expires_at + v_held
    from briefs b where b.id = t.brief_id and b.campaign_id = p_campaign and t.offer_state in ('offered', 'countered') and t.offer_expires_at is not null;

  if v_days > 0 then
    -- The campaign first: a brief or a creator can't be due after it.
    update campaigns set due_on = due_on + v_days where id = p_campaign and due_on is not null;
    update briefs set deadline = deadline + v_days where campaign_id = p_campaign and deadline is not null;
    update brief_plan p set final_delivery_on = p.final_delivery_on + v_days, updated_at = now()
      from briefs b where b.id = p.brief_id and b.campaign_id = p_campaign;
    update brief_creators bc set video_due_date = bc.video_due_date + v_days
      from briefs b where b.id = bc.brief_id and b.campaign_id = p_campaign and bc.video_due_date is not null;
  end if;
  return v_days;
end;
$$;
revoke all on function public.resume_campaign(uuid) from public, anon, authenticated;
grant execute on function public.resume_campaign(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 6 and 7. Product problems, extensions, and cancelling midway
-- ---------------------------------------------------------------------------
alter table brief_creators
  add column if not exists extra_days smallint not null default 0 check (extra_days between 0 and 365),
  add column if not exists product_problem text check (product_problem in ('late', 'lost', 'damaged')),
  add column if not exists product_problem_note text check (product_problem_note is null or length(product_problem_note) <= 500),
  add column if not exists product_problem_at timestamptz;

alter table campaign_creators
  add column if not exists product_to_return boolean not null default false,
  add column if not exists product_returned_at timestamptz;

-- Same as 0060, except cancelling: allowed once every creator who agreed is
-- either settled (dropped) or has an invoice that will be paid.
create or replace function public.guard_campaign_completion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  v_agreed integer;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if not (
      (old.status = 'draft' and new.status in ('requested', 'live', 'cancelled'))
      or (old.status = 'requested' and new.status in ('live', 'cancelled'))
      or (old.status = 'live' and new.status in ('paused', 'completed', 'cancelled'))
      or (old.status = 'paused' and new.status in ('live', 'cancelled'))
      or (old.status = 'completed' and new.status = 'live')
    ) then
      raise exception 'A % campaign can''t be changed to %.', old.status, new.status using errcode = 'check_violation';
    end if;

    select count(*)::int into v_agreed
    from brief_creator_tracking t join briefs br on br.id = t.brief_id
    where br.campaign_id = new.id and t.offer_state = 'accepted';

    if new.status = 'completed' then
      if v_agreed = 0 then
        raise exception 'Nothing to complete: no creator has agreed to any work on this campaign yet.' using errcode = 'check_violation';
      end if;
      select * into b from public.campaign_blockers(new.id);
      if b.open_offers > 0 or b.unpaid_creators > 0 or b.unapproved_videos > 0 then
        raise exception 'Can''t complete yet. Open offers: %. Videos to approve: %. Creators to pay: %.', b.open_offers, b.unapproved_videos, b.unpaid_creators
          using errcode = 'check_violation';
      end if;
      new.completed_at := coalesce(new.completed_at, now());
    end if;

    if new.status = 'cancelled' then
      if exists (
        select 1 from brief_creator_tracking t join briefs br on br.id = t.brief_id
        where br.campaign_id = new.id and t.offer_state = 'accepted'
          and not exists (select 1 from campaign_creators cc where cc.campaign_id = new.id and cc.creator_id = t.creator_id and cc.dropped_at is not null)
          and not exists (select 1 from invoices i where i.campaign_id = new.id and i.creator_id = t.creator_id and i.status in ('sent', 'approved', 'paid'))
      ) then
        raise exception 'Settle every creator who agreed before cancelling.' using errcode = 'check_violation';
      end if;
      new.cancelled_at := coalesce(new.cancelled_at, now());
    end if;

    if new.status = 'paused' then
      new.paused_at := now();
    elsif old.status = 'paused' then
      new.paused_at := null;
      new.pause_reason := null;
    end if;
    if old.status = 'completed' and new.status = 'live' then
      new.completed_at := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- All or nothing: every unsettled creator gets an amount, then it is cancelled.
create or replace function public.cancel_campaign_with_settlement(p_campaign uuid, p_settlements jsonb, p_reason text, p_actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  r record;
  s jsonb;
begin
  select status into v_status from campaigns where id = p_campaign for update;
  if v_status is null or v_status not in ('live', 'paused') then
    raise exception 'Only a live or paused campaign can be cancelled this way.' using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Say why it is being cancelled.' using errcode = 'check_violation';
  end if;

  for r in
    select distinct t.creator_id from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = p_campaign and t.offer_state = 'accepted'
      and not public.is_dropped(p_campaign, t.creator_id)
      and not public.has_live_invoice(p_campaign, t.creator_id)
  loop
    select e into s from jsonb_array_elements(coalesce(p_settlements, '[]'::jsonb)) e where e->>'creator_id' = r.creator_id::text limit 1;
    if s is null or s->>'amount' is null then
      raise exception 'Record what each creator is owed, even if it is zero.' using errcode = 'check_violation';
    end if;
    perform public.drop_creator(p_campaign, r.creator_id, (s->>'amount')::integer, left(trim(p_reason), 500), p_actor);
    if coalesce((s->>'product_to_return')::boolean, false) then
      update campaign_creators set product_to_return = true where campaign_id = p_campaign and creator_id = r.creator_id;
    end if;
  end loop;

  update deal_offers o set outcome = 'withdrawn', decided_at = now()
    from briefs b where b.id = o.brief_id and b.campaign_id = p_campaign and o.outcome is null;
  update brief_creator_tracking t set offer_state = 'withdrawn', updated_at = now(), updated_by = p_actor
    from briefs b where b.id = t.brief_id and b.campaign_id = p_campaign and t.offer_state in ('offered', 'countered');
  update campaigns set status = 'cancelled' where id = p_campaign;
end;
$$;
revoke all on function public.cancel_campaign_with_settlement(uuid, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.cancel_campaign_with_settlement(uuid, jsonb, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Ad rights extensions: a new small agreement and its own payment
-- ---------------------------------------------------------------------------
create table if not exists ad_rights_extensions (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  months smallint not null check (months in (1, 3, 6, 12)),
  fee integer not null check (fee between 1 and 10000000),
  state text not null default 'proposed' check (state in ('proposed', 'accepted', 'declined', 'withdrawn')),
  proposed_by text not null,
  proposed_at timestamptz not null default now(),
  answered_at timestamptz,
  paid_on date,
  reference text check (reference is null or length(trim(reference)) between 4 and 64),
  recorded_by text
);
create unique index if not exists ad_rights_extensions_one_open on ad_rights_extensions (brief_id, creator_id) where state = 'proposed';
create index if not exists ad_rights_extensions_creator_idx on ad_rights_extensions (creator_id, proposed_at desc);
alter table ad_rights_extensions enable row level security;
revoke all on ad_rights_extensions from anon, authenticated;

create or replace function public.guard_ad_rights_extension()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.state <> 'proposed' or new.paid_on is not null then
      raise exception 'An extension starts as a proposal.' using errcode = 'check_violation';
    end if;
    if not exists (select 1 from brief_creator_tracking t where t.brief_id = new.brief_id and t.creator_id = new.creator_id and t.offer_state = 'accepted' and t.ad_rights_months is not null) then
      raise exception 'There are no ad rights on this work to extend.' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if (new.brief_id, new.creator_id, new.months, new.fee) is distinct from (old.brief_id, old.creator_id, old.months, old.fee) then
    raise exception 'Withdraw it and propose a new one.' using errcode = 'check_violation';
  end if;
  if new.state is distinct from old.state and old.state <> 'proposed' then
    raise exception 'This extension was already answered.' using errcode = 'check_violation';
  end if;
  if new.paid_on is distinct from old.paid_on then
    if new.state <> 'accepted' then
      raise exception 'The creator has not agreed to this extension.' using errcode = 'check_violation';
    end if;
    if old.paid_on is not null then
      raise exception 'This is already paid.' using errcode = 'check_violation';
    end if;
    if new.paid_on > public.today_ist() then
      raise exception 'The payment date can''t be in the future.' using errcode = 'check_violation';
    end if;
    if new.reference is null then
      raise exception 'Enter the UTR from the bank.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_ad_rights_extension() from public, anon, authenticated;

drop trigger if exists ad_rights_extensions_guard on ad_rights_extensions;
create trigger ad_rights_extensions_guard
  before insert or update on ad_rights_extensions
  for each row execute function public.guard_ad_rights_extension();

-- ---------------------------------------------------------------------------
-- 9. "Signed" means BCN checked it. The sync from 0057 also counted a copy the
--    creator had only uploaded, and kept it after BCN sent that copy back.
--    Rows already stamped are left as they are.
-- ---------------------------------------------------------------------------
create or replace function public.sync_campaign_agreement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign uuid;
begin
  select campaign_id into v_campaign from briefs where id = new.brief_id;
  if v_campaign is null then
    return new;
  end if;
  insert into campaign_creators (campaign_id, creator_id, agreement_file_path, agreement_sent_at, signed_file_path, signed_at, signed_feedback)
  values (v_campaign, new.creator_id, new.mou_file_path, new.mou_sent_at, new.signed_mou_path, new.mou_received_at, new.signed_mou_feedback)
  on conflict (campaign_id, creator_id) do update set
    agreement_file_path = coalesce(excluded.agreement_file_path, campaign_creators.agreement_file_path),
    agreement_sent_at = coalesce(excluded.agreement_sent_at, campaign_creators.agreement_sent_at),
    signed_file_path = coalesce(excluded.signed_file_path, campaign_creators.signed_file_path),
    signed_at = coalesce(excluded.signed_at, campaign_creators.signed_at),
    signed_feedback = excluded.signed_feedback;
  return new;
end;
$$;

-- A video needs this brief's agreement checked (0068 read the campaign row).
create or replace function public.guard_video_unlock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
begin
  if new.type <> 'video' then
    return new;
  end if;
  if public.is_admin() or auth.role() = 'service_role' or auth.uid() is null then
    return new;
  end if;

  select campaign_id, product_needed into b from briefs where id = new.brief_id;

  if public.is_dropped(b.campaign_id, new.creator_id) or not exists (
    select 1 from brief_creators bc
    where bc.brief_id = new.brief_id and bc.creator_id = new.creator_id
      and (bc.mou_received_at is not null or bc.finalized_at is not null)
  ) then
    raise exception 'Unlocks when your agreement is signed and checked.';
  end if;

  if coalesce(b.product_needed, false) and not exists (
    select 1 from brief_creators bc
    where bc.brief_id = new.brief_id and bc.creator_id = new.creator_id and bc.shipping_status = 'delivered'
  ) then
    raise exception 'Unlocks when the product has been delivered.';
  end if;

  return new;
end;
$$;
revoke all on function public.guard_video_unlock() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- System health: this migration on the checklist
-- ---------------------------------------------------------------------------
create or replace function public.system_health_checks()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'm0041', to_regclass('public.brief_pricing') is not null,
    'm0042', to_regclass('public.brief_messages') is not null,
    'm0043', to_regclass('public.brief_reference_files') is not null,
    'm0044', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'creators' and column_name = 'source'),
    'm0045', exists (select 1 from pg_trigger where tgname = 'creators_guard_insert'),
    'm0046', to_regclass('public.rate_limit_hits') is not null,
    'm0047', true,
    'm0048', to_regclass('public.brief_creator_tracking') is not null,
    'm0049', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'briefs' and column_name = 'returned_at'),
    'm0050', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'deliverables' and column_name = 'slot'),
    'm0051', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'brief_creator_tracking' and column_name = 'product_returned_at'),
    'm0052', exists (select 1 from pg_proc where proname = 'purge_old_logs'),
    'm0053', to_regclass('public.option_items') is not null and to_regclass('public.creator_messages') is not null,
    'm0054', exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'creators_email_idx'),
    'm0055', to_regclass('public.creator_instagram') is not null,
    'm0057', to_regclass('public.invoices') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'creator_payout_details' and column_name = 'bank_changed_at'),
    'm0061', exists (select 1 from pg_trigger where tgname = 'brief_creator_tracking_sync_rate'),
    'm0063', exists (select 1 from pg_proc where proname = 'drop_creator'),
    'm0064', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'staff_accounts' and column_name = 'session_valid_after'),
    'm0065', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'leads' and column_name = 'converted_brand_id'),
    'm0066', to_regclass('public.brief_money') is not null and to_regclass('public.brief_limits') is not null and to_regclass('public.campaign_transfers') is not null,
    'm0067', exists (select 1 from pg_trigger where tgname = 'creator_payout_bank_change'),
    'm0068', exists (select 1 from pg_trigger where tgname = 'deliverables_video_unlock'),
    'm0069', to_regclass('public.ad_rights_extensions') is not null and exists (select 1 from pg_trigger where tgname = 'deliverables_script_release'),
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'creator_rates_hidden', not has_column_privilege('authenticated', 'public.brief_creators', 'commercial_rate', 'select'),
    'hidden_maximum_closed', not has_table_privilege('authenticated', 'public.brief_limits', 'select') and not has_table_privilege('anon', 'public.brief_limits', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;
revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;

commit;
