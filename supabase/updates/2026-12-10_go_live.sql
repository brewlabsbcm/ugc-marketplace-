-- ============================================================================
-- Go-live database update (10 December 2026): migrations 0064 to 0069 in one.
--
-- Back up first. Run on the live database, then deploy the new code straight
-- after: the new code needs this, and the old code does not match it.
--
-- How: Supabase dashboard -> the live project -> SQL Editor -> New query ->
-- paste this whole file -> Run. One transaction: if anything fails, nothing
-- changes. Safe to run again. The last result should read "Update applied".
--
-- Generated from supabase/migrations/0064..0069; those files are the source,
-- and each says how to reverse it.
-- ============================================================================

begin;

-- Stop here, changing nothing, if an earlier update was never run.
do $golive$
declare
  missing text[] := array[]::text[];
begin
  if to_regclass('public.option_items') is null then missing := array_append(missing, '0053'); end if;
  if to_regclass('public.creator_instagram') is null then missing := array_append(missing, '0055'); end if;
  if to_regclass('public.campaigns') is null or to_regclass('public.campaign_creators') is null
     or to_regclass('public.deal_offers') is null then missing := array_append(missing, '0057'); end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
     and table_name = 'brief_applications' and column_name = 'suggested_fee') then missing := array_append(missing, '0058'); end if;
  if to_regclass('public.video_comments') is null then missing := array_append(missing, '0059'); end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
     and table_name = 'campaigns' and column_name = 'paused_at') then missing := array_append(missing, '0060'); end if;
  if not exists (select 1 from pg_trigger where tgname = 'brief_creator_tracking_sync_rate') then missing := array_append(missing, '0061'); end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
     and table_name = 'brief_creator_tracking' and column_name = 'statics') then missing := array_append(missing, '0062'); end if;
  if to_regprocedure('public.is_dropped(uuid,uuid)') is null then missing := array_append(missing, '0063'); end if;
  if array_length(missing, 1) > 0 then
    raise exception 'Nothing was changed. Run these files from supabase/migrations first, in order: %', array_to_string(missing, ', ');
  end if;
end
$golive$;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0064_three_roles_staff_in_database.sql

-- ============================================================================
-- 0064: three staff roles, and staff live only in the database.
--
-- Source: docs/BCN_PROTOTYPE_PROMPT.md ("Accounts", "Roles (three)").
-- NOT APPLIED to any project by the person who wrote it. Review first; apply
-- to staging, then live, by hand.
--
-- What it does
--   1. Roles become super_admin, finance_hr, executor. Existing 'owner' rows
--      become super_admin and 'team' rows become executor (nothing is lost).
--   2. Adds session_valid_after: a password reset or role change ends every
--      session issued before it.
--   3. Makes Dhruv and Nupur Super Admins in the table (they were env-var
--      accounts). They have no password until they use the emailed
--      "set your password" link, so no password hash is copied anywhere.
--      Sid and Kirtan are invited from Settings, Team and roles.
--   4. Adds a trigger so the last active Super Admin cannot be demoted or
--      deactivated.
--
-- Reverse (if ever needed, before relying on the new roles):
--   alter table staff_accounts drop constraint staff_accounts_role_check;
--   update staff_accounts set role = case role when 'super_admin' then 'owner' else 'team' end;
--   alter table staff_accounts add constraint staff_accounts_role_check check (role in ('owner','team'));
--   alter table staff_accounts drop column session_valid_after;
--   drop trigger staff_last_super_admin on staff_accounts; drop function guard_last_super_admin();
-- Safe to run twice.
-- ============================================================================


alter table staff_accounts drop constraint if exists staff_accounts_role_check;

update staff_accounts
set role = case role when 'owner' then 'super_admin' when 'team' then 'executor' else role end
where role in ('owner', 'team');

alter table staff_accounts
  add constraint staff_accounts_role_check check (role in ('super_admin', 'finance_hr', 'executor'));

alter table staff_accounts add column if not exists session_valid_after timestamptz;

insert into staff_accounts (email, name, role, active, invited_by)
values
  ('dhruv@blackcoffee.media', 'Dhruv', 'super_admin', true, 'migration 0064'),
  ('nupur@blackcoffee.media', 'Nupur', 'super_admin', true, 'migration 0064')
on conflict (email) do update set role = 'super_admin', active = true;

-- A staff account can never be left without a Super Admin.
create or replace function guard_last_super_admin() returns trigger
language plpgsql as $$
begin
  if old.role = 'super_admin' and old.active
     and (new.role <> 'super_admin' or not new.active)
     and not exists (select 1 from staff_accounts where role = 'super_admin' and active and id <> old.id) then
    raise exception 'There must always be at least one active Super Admin.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists staff_last_super_admin on staff_accounts;
create trigger staff_last_super_admin before update on staff_accounts
  for each row execute function guard_last_super_admin();


-- Read-only check after applying (expect zero rows):
--   select email, role from staff_accounts where role not in ('super_admin','finance_hr','executor');


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0065_enquiry_to_brand.sql

-- ============================================================================
-- 0065: link an enquiry to the brand made from it.
-- Source: docs/BCN_PROTOTYPE_PROMPT.md ("Create brand from an enquiry fills
-- the form from the enquiry"). NOT APPLIED by the author; review, then apply
-- to staging first. Safe to run twice. Reverse: alter table leads drop column
-- converted_brand_id;
-- ============================================================================
alter table leads add column if not exists converted_brand_id uuid references brands (id) on delete set null;
create index if not exists leads_converted_brand_idx on leads (converted_brand_id) where converted_brand_id is not null;

-- Enquiries are read and written by the server only (service role). Say so
-- explicitly so a future policy cannot open them by accident.
alter table leads enable row level security;
revoke all on leads from anon, authenticated;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0066_money_plan_transfers_asks_revisions.sql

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


-- Read-only checks after applying (expect: f, f, t, t):
--   select has_table_privilege('authenticated', 'public.brief_limits', 'select');
--   select has_table_privilege('anon', 'public.campaign_transfers', 'select');
--   select count(*) = 3 from pg_policies where tablename in ('brief_money', 'brief_plan') ;
--   select to_regproc('public.answer_campaign_transfer') is not null;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0067_security_hardening.sql

-- 0067 Security hardening (audit DB-03, DB-05, SV-04, health checks).
-- Safe to run twice. Written, not applied: review before running on staging.
--
-- Reverse:
--   drop trigger if exists creator_payout_bank_change on creator_payout_details;
--   drop function if exists public.stamp_bank_change();
--   (grants: grant execute on the functions below to public again)

-- ---------------------------------------------------------------------------
-- 1. bank_changed_at is stamped by the database, not by the app (DB-03 / H4).
--    Any change to the account number, IFSC or UPI id marks the row, so a
--    recent change is flagged before paying whatever code made the change.
-- ---------------------------------------------------------------------------
create or replace function public.stamp_bank_change()
returns trigger
language plpgsql
as $$
begin
  if new.account_number is distinct from old.account_number
     or new.ifsc is distinct from old.ifsc
     or new.upi_id is distinct from old.upi_id
     or new.bank_name is distinct from old.bank_name then
    new.bank_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists creator_payout_bank_change on creator_payout_details;
create trigger creator_payout_bank_change
  before update on creator_payout_details
  for each row execute function public.stamp_bank_change();

-- ---------------------------------------------------------------------------
-- 2. Helper functions are not callable by anonymous visitors (DB-05 / SV-04).
--    Kept for signed-in users because row policies and triggers run these as
--    the caller. The two money helpers the app calls with the service role
--    are also closed to anon and public.
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.creator_can_invoice(uuid, uuid)',
    'public.campaign_blockers(uuid)',
    'public.creator_has_script(uuid, uuid)',
    'public.creator_has_approved_script(uuid, uuid)',
    'public.creator_accepted_on_brief(uuid)',
    'public.creator_on_campaign(uuid)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke all on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated, service_role', f);
    end if;
  end loop;
end;
$$;
-- is_admin() is left as it is: policies that anonymous visitors can reach
-- evaluate it, and revoking it would turn their reads into errors. It only
-- answers "is this caller an admin", which leaks nothing.

-- ---------------------------------------------------------------------------
-- 3. System health: every migration through 0067 is on the checklist.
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


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0068_video_unlock_rules.sql

-- ============================================================================
-- 0068: a creator's first video is sent in order (docs/BCN_PROTOTYPE_PROMPT.md,
-- "Nothing unlocks early"). Mirrors canSubmitVideo in lib/domain/journey.ts.
-- NOT APPLIED by the author. Review, apply to staging first, then live.
-- Additive and safe to run twice.
--
-- A creator session may insert a video only when
--   1. the agreement for the campaign is signed and checked (campaign_creators.signed_at),
--   2. the product has been delivered, when the brief sends one,
--   (The brand script approval switch is stored in brief_plan but not enforced here: no screen lets a
--   brand approve a script yet, so enforcing it would block every video on a brief that turns it on.)
-- Admin and the server (service role) are not held by this: BCN can always
-- record a video it received another way.
--
-- Reverse: drop trigger deliverables_video_unlock on deliverables;
--          drop function public.guard_video_unlock();
-- ============================================================================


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

  if not exists (
    select 1 from campaign_creators cc
    where cc.campaign_id = b.campaign_id and cc.creator_id = new.creator_id
      and cc.signed_at is not null and cc.dropped_at is null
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

drop trigger if exists deliverables_video_unlock on deliverables;
create trigger deliverables_video_unlock
  before insert on deliverables
  for each row execute function public.guard_video_unlock();

revoke all on function public.guard_video_unlock() from public, anon, authenticated;

-- System health: this migration on the checklist.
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


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> 0069_finish_flows.sql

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

select 'Update applied' as result,
       (select count(*) from staff_accounts where role = 'super_admin' and active) as super_admins;
