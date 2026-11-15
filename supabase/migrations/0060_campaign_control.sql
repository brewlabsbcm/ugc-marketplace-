-- ============================================================================
-- Campaign control (16 Nov 2026).
--
-- A campaign with no briefs, no creators and no videos could be marked
-- completed (the only rule was "no open offers, nothing unpaid, no unapproved
-- videos", and an empty campaign has none of those). This puts the missing
-- rules in the database, where every screen and action has to obey them:
--
--   * Which status can move to which (a campaign can't jump from a draft to
--     completed, or come back from cancelled).
--   * A campaign can only be completed while live, and only if a creator
--     actually agreed to work on it (plus the existing three blockers).
--   * A campaign can only be cancelled while no creator has agreed to work
--     and nothing has been invoiced: otherwise complete it, or pause it.
--   * New: paused. A live campaign can be put on hold and resumed.
--   * A completed campaign can be reopened (back to live) by BCN.
--
-- Additive and safe to run twice: the same trigger function is replaced, the
-- status check is widened, two nullable columns are added. No rows change.
-- ============================================================================

begin;

alter table campaigns drop constraint if exists campaigns_status_check;
alter table campaigns
  add constraint campaigns_status_check check (status in ('draft', 'requested', 'live', 'paused', 'completed', 'cancelled'));

alter table campaigns add column if not exists paused_at timestamptz;
alter table campaigns add column if not exists pause_reason text check (pause_reason is null or length(pause_reason) <= 300);

create or replace function public.guard_campaign_completion()
returns trigger
language plpgsql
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
      if v_agreed > 0 or exists (select 1 from invoices i where i.campaign_id = new.id and i.status <> 'void') then
        raise exception 'Can''t cancel: creators have agreed to work or invoiced. Complete the campaign, or pause it.' using errcode = 'check_violation';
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

drop trigger if exists campaigns_guard_completion on campaigns;
create trigger campaigns_guard_completion
  before update on campaigns
  for each row execute function public.guard_campaign_completion();

-- Accepting a deal is one thing, not five: the offer's outcome, the deal, the
-- creator being on the brief, and their campaign agreement row. Done in one
-- transaction so a failure part way can't leave them disagreeing (a deal
-- agreed while its offer still reads "open", or an agreed creator who never
-- gets the brief). It also refuses a campaign that is paused or finished.
-- Called only by the server (service role), after it has checked who is asking.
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

commit;

-- Checks to run after (read only):
-- select status, count(*) from campaigns group by 1;
-- select id, name from campaigns where status = 'completed'
--   and not exists (select 1 from brief_creator_tracking t join briefs b on b.id = t.brief_id
--                   where b.campaign_id = campaigns.id and t.offer_state = 'accepted');   -- completed with no work (junk)
