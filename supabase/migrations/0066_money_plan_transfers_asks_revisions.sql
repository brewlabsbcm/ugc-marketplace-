-- ============================================================================
-- 0066: the rules of docs/BCN_PROTOTYPE_PROMPT.md that belong in the database.
-- NOT APPLIED by the author. Review, apply to staging first, then live.
-- Additive and safe to run twice. Mirrors lib/domain/*.ts (the tested rules).
--
--  1. brief_money  - the three money lines of a brief (content fee per video,
--                    ad rights for 1/3/6/12 months, posting). Creators read it
--                    on briefs open to apply; brands and anyone else cannot.
--  2. brief_limits - "maximum we can pay" per creator. No policy at all:
--                    only the server (service role) can read it. Creators and
--                    brands never see it.
--  3. brief_plan   - final delivery date and the two approval switches
--                    (creators, scripts). Brands read their own; only the
--                    server writes.
--  4. campaign_transfers + two functions - ownership hand-over that the other
--                    person must accept. Nothing changes until then.
--  5. brief_applications: ask for a different total ONCE, with a reason, and
--                    a request above the maximum is flagged. Closes the audit
--                    hole DB-08 (a creator could insert any status or fee).
--  6. deliverables: at most 2 rounds of changes; a third only when BCN
--                    allows one more.
--
-- Reverse (before data depends on it): drop the objects named above.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1 to 3. Money lines, hidden maximum, plan
-- ---------------------------------------------------------------------------
create table if not exists brief_money (
  brief_id uuid primary key references briefs (id) on delete cascade,
  videos smallint not null check (videos between 1 and 20),
  content_fee_per_video integer not null check (content_fee_per_video between 1 and 10000000),
  ad_rights_months smallint check (ad_rights_months in (1, 3, 6, 12)),
  ad_rights_fee integer not null default 0 check (ad_rights_fee between 0 and 10000000),
  posting_fee integer not null default 0 check (posting_fee between 0 and 10000000),
  updated_at timestamptz not null default now(),
  -- Ad rights has an amount only when it has a period, and the other way round.
  check ((ad_rights_months is null and ad_rights_fee = 0) or (ad_rights_months is not null and ad_rights_fee >= 1))
);
alter table brief_money enable row level security;

drop policy if exists "creators read money on open briefs" on brief_money;
create policy "creators read money on open briefs"
  on brief_money for select
  using (
    exists (select 1 from creators c where c.auth_user_id = (select auth.uid()) and c.status = 'approved')
    and exists (
      select 1 from briefs b
      where b.id = brief_money.brief_id and b.open_for_applications = true and b.review_status = 'approved'
    )
  );

create table if not exists brief_limits (
  brief_id uuid primary key references briefs (id) on delete cascade,
  max_per_creator integer not null check (max_per_creator between 1 and 10000000),
  updated_at timestamptz not null default now()
);
alter table brief_limits enable row level security;
revoke all on brief_limits from anon, authenticated;

create table if not exists brief_plan (
  brief_id uuid primary key references briefs (id) on delete cascade,
  final_delivery_on date not null,
  approve_creators boolean not null default false,
  approve_scripts boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table brief_plan enable row level security;
revoke insert, update, delete on brief_plan from anon, authenticated;

drop policy if exists "brand reads own brief plan" on brief_plan;
create policy "brand reads own brief plan"
  on brief_plan for select
  using (
    exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_plan.brief_id and br.auth_user_id = (select auth.uid()) and br.status = 'active'
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Ownership hand-over
-- ---------------------------------------------------------------------------
create table if not exists campaign_transfers (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns (id) on delete cascade,
  from_email text not null check (from_email = lower(from_email)),
  to_email text not null check (to_email = lower(to_email) and to_email <> from_email),
  state text not null default 'pending' check (state in ('pending', 'accepted', 'declined', 'cancelled')),
  forced boolean not null default false, -- a Super Admin reassigned it without acceptance (to confirm)
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
-- One waiting hand-over per campaign.
create unique index if not exists campaign_transfers_one_pending on campaign_transfers (campaign_id) where state = 'pending';
alter table campaign_transfers enable row level security;
revoke all on campaign_transfers from anon, authenticated;

-- The owner asks. Only the current owner can; nothing changes yet.
create or replace function public.request_campaign_transfer(p_campaign uuid, p_actor text, p_to text, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_owner text; v_id uuid;
begin
  select lower(owner_email) into v_owner from campaigns where id = p_campaign for update;
  if not found then raise exception 'That campaign no longer exists.' using errcode = 'P0001'; end if;
  if v_owner is null or v_owner <> lower(p_actor) then
    raise exception 'Only the owner can hand a campaign over.' using errcode = 'P0001';
  end if;
  if lower(p_to) = v_owner then raise exception 'They already own it.' using errcode = 'P0001'; end if;
  if not exists (select 1 from staff_accounts where email = lower(p_to) and active and role in ('super_admin', 'executor')) then
    raise exception 'They cannot own campaigns.' using errcode = 'P0001';
  end if;
  insert into campaign_transfers (campaign_id, from_email, to_email, note)
  values (p_campaign, v_owner, lower(p_to), p_note) returning id into v_id;
  return v_id;
end $$;

-- The other person answers. Only they can accept or decline; only the sender can cancel.
create or replace function public.answer_campaign_transfer(p_transfer uuid, p_actor text, p_answer text)
returns text language plpgsql security definer set search_path = public as $$
declare t campaign_transfers%rowtype;
begin
  select * into t from campaign_transfers where id = p_transfer for update;
  if not found then raise exception 'That hand-over no longer exists.' using errcode = 'P0001'; end if;
  if t.state <> 'pending' then raise exception 'That hand-over was already answered.' using errcode = 'P0001'; end if;
  if p_answer = 'cancel' then
    if lower(p_actor) <> t.from_email then raise exception 'Only the sender can cancel it.' using errcode = 'P0001'; end if;
    update campaign_transfers set state = 'cancelled', answered_at = now() where id = t.id;
    return 'cancelled';
  end if;
  if lower(p_actor) <> t.to_email then raise exception 'Only the person it was offered to can answer.' using errcode = 'P0001'; end if;
  if p_answer = 'accept' then
    -- The owner may have changed since it was asked: the hand-over is then void.
    if not exists (select 1 from campaigns where id = t.campaign_id and lower(owner_email) = t.from_email) then
      update campaign_transfers set state = 'cancelled', answered_at = now() where id = t.id;
      raise exception 'The owner changed since this was asked.' using errcode = 'P0001';
    end if;
    update campaigns set owner_email = t.to_email, updated_at = now() where id = t.campaign_id;
    update campaign_transfers set state = 'accepted', answered_at = now() where id = t.id;
    return 'accepted';
  elsif p_answer = 'decline' then
    update campaign_transfers set state = 'declined', answered_at = now() where id = t.id;
    return 'declined';
  end if;
  raise exception 'Unknown answer.' using errcode = 'P0001';
end $$;

-- Only the server calls these (with the service role). Nobody else.
revoke all on function public.request_campaign_transfer(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.answer_campaign_transfer(uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Asking for a different total, once
-- ---------------------------------------------------------------------------
-- The reason for asking lives in the existing fee_reason column (migration 0058).
alter table brief_applications add column if not exists asked_count smallint not null default 0 check (asked_count between 0 and 1);
alter table brief_applications add column if not exists above_maximum boolean not null default false;
alter table brief_applications add column if not exists final_offer_total integer check (final_offer_total is null or final_offer_total >= 1);

-- A creator's own row can only start as a plain, pending application: no
-- decision, no flag, no final offer, at most one ask with a reason (audit DB-08).
create or replace function public.guard_application_input()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_max integer; v_shown integer;
begin
  if tg_op = 'INSERT' then
    if (select auth.role()) = 'service_role' then return new; end if;
    if new.status <> 'pending' or new.decided_at is not null or new.final_offer_total is not null or new.above_maximum then
      raise exception 'An application starts as pending, with no decision.' using errcode = 'check_violation';
    end if;
    select max_per_creator into v_max from brief_limits where brief_id = new.brief_id;
    select coalesce(bm.videos * bm.content_fee_per_video + bm.ad_rights_fee + bm.posting_fee, bp.creator_pay)
      into v_shown from brief_pricing bp left join brief_money bm on bm.brief_id = bp.brief_id where bp.brief_id = new.brief_id;
    if new.suggested_fee is not null then
      if new.asked_count <> 1 or coalesce(length(trim(new.fee_reason)), 0) < 5 then
        raise exception 'Asking for a different total needs a short reason, and can be done once.' using errcode = 'check_violation';
      end if;
      if v_shown is not null and new.suggested_fee = v_shown then
        raise exception 'That is the total already shown.' using errcode = 'check_violation';
      end if;
      new.above_maximum := v_max is not null and new.suggested_fee > v_max;
    else
      new.asked_count := 0; new.above_maximum := false;
    end if;
    return new;
  end if;
  -- Updates: the ask can never be made again, and a creator cannot touch the decision fields.
  if new.asked_count < old.asked_count or (old.asked_count = 1 and new.suggested_fee is distinct from old.suggested_fee and (select auth.role()) <> 'service_role') then
    raise exception 'You can ask for a different total once.' using errcode = 'check_violation';
  end if;
  if (select auth.role()) <> 'service_role'
     and (new.status, new.decided_at, new.final_offer_total, new.above_maximum) is distinct from (old.status, old.decided_at, old.final_offer_total, old.above_maximum) then
    raise exception 'Only BCN decides an application.' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists brief_applications_guard_input on brief_applications;
create trigger brief_applications_guard_input
  before insert or update on brief_applications
  for each row execute function public.guard_application_input();

-- ---------------------------------------------------------------------------
-- 6. Two rounds of changes
-- ---------------------------------------------------------------------------
alter table deliverables add column if not exists extra_round_allowed boolean not null default false;

-- Asking for changes on a video is round `revision`. Rounds 1 and 2 are always
-- allowed; round 3 only when BCN allowed one more; never a fourth.
create or replace function public.guard_revision_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'video' and new.status = 'rejected' and old.status is distinct from 'rejected' then
    if old.revision >= 4 or (old.revision = 3 and not new.extra_round_allowed) then
      raise exception 'Two rounds of changes are used. Allow one more, or drop the creator with part payment.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists deliverables_revision_limit on deliverables;
create trigger deliverables_revision_limit
  before update on deliverables
  for each row execute function public.guard_revision_limit();

commit;

-- Read-only checks after applying (expect: f, f, t, t):
--   select has_table_privilege('authenticated', 'public.brief_limits', 'select');
--   select has_table_privilege('anon', 'public.campaign_transfers', 'select');
--   select count(*) = 3 from pg_policies where tablename in ('brief_money', 'brief_plan') ;
--   select to_regproc('public.answer_campaign_transfer') is not null;
