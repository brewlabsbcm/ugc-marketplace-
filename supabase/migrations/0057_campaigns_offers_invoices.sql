-- ============================================================================
-- Campaigns, offers, invoices and payments (DECISIONS.md 2026-11-14).
--
-- The structure becomes brand -> campaign -> briefs -> deals:
--   campaigns            one brand's piece of work: name, dates, who runs it, stage
--   campaign_finance     BCN only: the budget for creators and what the brand pays
--   briefs.campaign_id   every brief belongs to a campaign
--   brief_creator_tracking (the deal)   per creator per brief: videos x fee per
--                        video, now with an offer state, deadline and "final"
--   deal_offers          every offer and counter-offer, both ways, with reasons
--   campaign_creators    per creator per campaign: the agreement, and a
--                        settlement if they're dropped
--   invoices             one per creator per campaign, built by the platform
--   payments             what was paid against an invoice, how, and the UTR
--   creator_payout_details  gains legal name, GST and billing address
--
-- Rules the database enforces from now on:
--   * an invoice is only accepted once every accepted deal of that creator in
--     the campaign has all its videos approved, and their legal name, PAN,
--     billing address and bank account are on file
--   * one live invoice per creator per campaign; invoice numbers unique per creator
--   * a campaign can't be marked completed while an offer is open or any
--     creator on it is unpaid (or settled, if dropped)
--
-- Additive and safe on live data: no column is dropped or renamed, and the
-- app keeps working on the old columns until each screen moves over. Today's
-- data is copied across at the end: each brief becomes a campaign of its own,
-- each creator on it gets a deal at their current rate, agreements and
-- invoices move to their new tables. Runs in one transaction.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Campaigns
-- ---------------------------------------------------------------------------
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands (id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 120),
  -- draft: a brand's brief they haven't sent to BCN yet (BCN never sees it).
  status text not null default 'live' check (status in ('draft', 'requested', 'live', 'completed', 'cancelled')),
  owner_email text,
  starts_on date,
  due_on date,
  -- A brand's request, in their words, while status = 'requested'.
  request_note text check (request_note is null or length(request_note) <= 4000),
  requested_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_by text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaigns_brand_idx on campaigns (brand_id, created_at desc);
create index if not exists campaigns_status_idx on campaigns (status, created_at desc);

-- BCN's money on a campaign. Its own table so brands can never read it
-- (RLS can't hide a column from one kind of user). Service role only.
create table if not exists campaign_finance (
  campaign_id uuid primary key references campaigns (id) on delete cascade,
  creator_budget integer check (creator_budget is null or creator_budget >= 0),
  brand_fee integer check (brand_fee is null or brand_fee >= 0),
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table campaign_finance enable row level security;

alter table briefs add column if not exists campaign_id uuid references campaigns (id) on delete restrict;
-- How many videos the brief needs in total, across all its creators. (The
-- existing videos_needed means videos per creator, and the current creator
-- screens read it that way, so it keeps that meaning: the default for a new deal.)
alter table briefs add column if not exists videos_wanted integer check (videos_wanted is null or videos_wanted between 1 and 500);
create index if not exists briefs_campaign_idx on briefs (campaign_id);

-- Is this signed-in creator on this campaign (accepted on any of its briefs)?
-- Security definer so the check doesn't loop through the briefs policies.
create or replace function public.creator_on_campaign(p_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from briefs b
    join brief_creators bc on bc.brief_id = b.id
    join creators c on c.id = bc.creator_id
    where b.campaign_id = p_campaign
      and bc.decision = 'accepted'
      and c.auth_user_id = (select auth.uid())
  );
$$;

alter table campaigns enable row level security;

drop policy if exists "brand reads own campaigns" on campaigns;
create policy "brand reads own campaigns"
  on campaigns for select
  using (exists (select 1 from brands where brands.id = campaigns.brand_id and brands.auth_user_id = (select auth.uid())));

drop policy if exists "creator reads campaigns they are on" on campaigns;
create policy "creator reads campaigns they are on"
  on campaigns for select
  using (public.creator_on_campaign(campaigns.id));

-- ---------------------------------------------------------------------------
-- Deals and offers
-- ---------------------------------------------------------------------------
-- A brief can be negotiable (creators may suggest a fee) or fixed.
alter table brief_pricing add column if not exists negotiable boolean not null default true;

-- The deal is the existing per-creator, per-brief tracking row (videos and
-- rate_per_video already live there, BCN-only). It gains the offer state.
-- Existing rows were agreed offline, so they start as accepted.
alter table brief_creator_tracking
  add column if not exists offer_state text not null default 'accepted'
    check (offer_state in ('offered', 'countered', 'accepted', 'declined', 'withdrawn', 'expired')),
  add column if not exists offer_final boolean not null default false,
  add column if not exists offer_sent_at timestamptz,
  add column if not exists offer_expires_at timestamptz,
  add column if not exists accepted_at timestamptz;

create index if not exists brief_creator_tracking_open_offers_idx
  on brief_creator_tracking (offer_expires_at)
  where offer_state in ('offered', 'countered');

-- Every offer and counter-offer. BCN-only table; creators see their own
-- through the app, which checks who they are first.
create table if not exists deal_offers (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null,
  creator_id uuid not null,
  from_party text not null check (from_party in ('bcn', 'creator')),
  videos integer not null check (videos between 1 and 20),
  fee_per_video integer not null check (fee_per_video between 0 and 10000000),
  reason text check (reason is null or length(reason) <= 1000),
  is_final boolean not null default false,
  -- What happened to it: null while it's the open offer.
  outcome text check (outcome is null or outcome in ('accepted', 'declined', 'countered', 'withdrawn', 'expired', 'superseded')),
  created_by text not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  foreign key (brief_id, creator_id) references brief_creators (brief_id, creator_id) on delete cascade,
  -- A creator's suggestion always comes with a reason.
  check (from_party = 'bcn' or length(trim(coalesce(reason, ''))) >= 10)
);
create index if not exists deal_offers_deal_idx on deal_offers (brief_id, creator_id, created_at);
alter table deal_offers enable row level security;

-- ---------------------------------------------------------------------------
-- Agreement per creator per campaign
-- ---------------------------------------------------------------------------
create table if not exists campaign_creators (
  campaign_id uuid not null references campaigns (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  agreement_file_path text,
  agreement_sent_at timestamptz,
  signed_file_path text,
  signed_at timestamptz,
  signed_feedback text,
  -- Dropped mid-campaign: what BCN settled on paying them (0 for nothing).
  dropped_at timestamptz,
  settlement_amount integer check (settlement_amount is null or settlement_amount >= 0),
  created_at timestamptz not null default now(),
  primary key (campaign_id, creator_id)
);
alter table campaign_creators enable row level security;

drop policy if exists "creator reads own campaign agreements" on campaign_creators;
create policy "creator reads own campaign agreements"
  on campaign_creators for select
  using (exists (select 1 from creators c where c.id = campaign_creators.creator_id and c.auth_user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- What an invoice needs from the creator
-- ---------------------------------------------------------------------------
alter table creator_payout_details
  add column if not exists legal_name text check (legal_name is null or length(trim(legal_name)) between 2 and 120),
  add column if not exists gst_registered boolean not null default false,
  add column if not exists gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  add column if not exists billing_address_line1 text check (billing_address_line1 is null or length(trim(billing_address_line1)) between 3 and 200),
  add column if not exists billing_address_line2 text check (billing_address_line2 is null or length(billing_address_line2) <= 200),
  add column if not exists billing_city text check (billing_city is null or length(trim(billing_city)) between 2 and 80),
  add column if not exists billing_state text check (billing_state is null or length(trim(billing_state)) between 2 and 80),
  add column if not exists billing_pincode text check (billing_pincode is null or billing_pincode ~ '^[1-9][0-9]{5}$'),
  -- When the bank account last changed: a recent change is flagged before paying.
  add column if not exists bank_changed_at timestamptz;

alter table creator_payout_details drop constraint if exists creator_payout_gst_needs_gstin;
alter table creator_payout_details add constraint creator_payout_gst_needs_gstin check (not gst_registered or gstin is not null);

-- ---------------------------------------------------------------------------
-- Invoices and payments
-- ---------------------------------------------------------------------------
create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns (id) on delete restrict,
  creator_id uuid not null references creators (id) on delete restrict,
  number text not null check (length(trim(number)) between 1 and 40),
  issued_on date not null default current_date,
  -- [{ brief_id, title, format, videos, fee_per_video, amount }]
  lines jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array'),
  subtotal integer not null check (subtotal >= 0),
  gst_rate numeric(4, 2) not null default 0 check (gst_rate between 0 and 28),
  gst_amount integer not null default 0 check (gst_amount >= 0),
  total integer not null,
  -- Who billed: a copy of their details as they were on the day (name, PAN,
  -- GSTIN, address, email, phone, bank name, last 4 digits, IFSC).
  seller jsonb not null default '{}'::jsonb,
  status text not null default 'sent' check (status in ('sent', 'returned', 'approved', 'paid', 'void')),
  return_reason text check (return_reason is null or length(return_reason) <= 1000),
  -- Invoices from before this migration were files or links; kept as they were.
  legacy_file text,
  pdf_path text,
  sent_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text,
  created_at timestamptz not null default now(),
  check (total = subtotal + gst_amount),
  check (status <> 'returned' or return_reason is not null)
);
create unique index if not exists invoices_one_live_per_campaign on invoices (campaign_id, creator_id) where status not in ('void', 'returned');
create unique index if not exists invoices_number_per_creator on invoices (creator_id, lower(number)) where status <> 'void';
create index if not exists invoices_status_idx on invoices (status, sent_at desc);
alter table invoices enable row level security;

drop policy if exists "creator reads own invoices" on invoices;
create policy "creator reads own invoices"
  on invoices for select
  using (exists (select 1 from creators c where c.id = invoices.creator_id and c.auth_user_id = (select auth.uid())));

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null unique references invoices (id) on delete restrict,
  amount integer not null check (amount >= 0),
  method text not null default 'bank_transfer' check (method in ('bank_transfer', 'payout')),
  -- The UTR for a bank transfer.
  reference text check (reference is null or length(trim(reference)) between 4 and 64),
  -- For payouts later: the provider and its own id for the transfer.
  provider text,
  provider_ref text,
  status text not null default 'paid' check (status in ('initiated', 'paid', 'failed')),
  paid_on date not null default current_date,
  recorded_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists payments_paid_on_idx on payments (paid_on desc);
alter table payments enable row level security;

drop policy if exists "creator reads own payments" on payments;
create policy "creator reads own payments"
  on payments for select
  using (exists (
    select 1 from invoices i join creators c on c.id = i.creator_id
    where i.id = payments.invoice_id and c.auth_user_id = (select auth.uid())
  ));

-- What a brief's campaign should be while the brand-request screens still
-- work brief by brief: a brand's draft stays hidden, a brand's request waits
-- for BCN, anything BCN accepted or made is live.
create or replace function public.brief_campaign_status(p_origin text, p_review text, p_shared timestamptz)
returns text
language sql
immutable
as $$
  select case
    when p_origin = 'brand' and p_review = 'draft' then 'draft'
    when p_origin = 'brand' and p_shared is null and p_review in ('pending', 'declined') then 'requested'
    else 'live'
  end;
$$;

-- ---------------------------------------------------------------------------
-- Copy today's data across (before the rules below switch on)
-- ---------------------------------------------------------------------------

-- Each brief becomes a campaign of its own, named after it. A brand's
-- request that BCN hasn't taken up yet becomes a requested campaign. The
-- campaign takes the brief's own id, so the steps below find it without a
-- temporary table (the Supabase SQL editor doesn't keep one between
-- statements), and running this again changes nothing.
insert into campaigns (id, brand_id, name, status, owner_email, due_on, requested_at, created_by, created_at)
select
  b.id,
  b.brand_id,
  left(b.title, 120),
  public.brief_campaign_status(b.origin::text, b.review_status::text, b.shared_at),
  b.owner_email,
  b.deadline::date,
  case when b.origin = 'brand' then b.created_at end,
  coalesce(b.created_by, 'system'),
  b.created_at
from briefs b
where b.campaign_id is null
on conflict (id) do nothing;

update briefs b set campaign_id = b.id where b.campaign_id is null and exists (select 1 from campaigns c where c.id = b.id);

-- The brand's own budget on a brief was its ask; keep it as the campaign's
-- budget for creators until BCN sets one.
insert into campaign_finance (campaign_id, creator_budget, updated_by)
select b.campaign_id, b.max_budget, 'migration 0057'
from briefs b
where b.campaign_id = b.id
on conflict (campaign_id) do nothing;

-- A deal for every accepted creator who doesn't have a tracking row yet.
-- Fee per video: BCN's price on the brief, split over the videos. Creators
-- still pending (shortlisted, waiting for the brand) get no deal: no fee was
-- agreed with them, so BCN sends them an offer from the new screens.
insert into brief_creator_tracking (brief_id, creator_id, videos, rate_per_video, offer_state, accepted_at, updated_by)
select
  bcr.brief_id,
  bcr.creator_id,
  greatest(coalesce(b.videos_needed, 1), 1),
  case when bp.creator_pay is not null then bp.creator_pay / greatest(coalesce(b.videos_needed, 1), 1) end,
  'accepted',
  bcr.commercials_agreed_at,
  'migration 0057'
from brief_creators bcr
join briefs b on b.id = bcr.brief_id
left join brief_pricing bp on bp.brief_id = bcr.brief_id
where bcr.decision = 'accepted'
on conflict (brief_id, creator_id) do nothing;

update brief_creator_tracking t
set videos = greatest(coalesce(b.videos_needed, 1), 1)
from briefs b
where b.id = t.brief_id and t.videos is null;

update brief_creator_tracking t
set rate_per_video = bp.creator_pay / greatest(t.videos, 1)
from brief_pricing bp
where bp.brief_id = t.brief_id and t.rate_per_video is null;

update brief_creator_tracking t
set offer_state = 'withdrawn'
from brief_creators bcr
where bcr.brief_id = t.brief_id and bcr.creator_id = t.creator_id and bcr.decision = 'rejected';

-- Agreements: one per creator per campaign, from the brief's agreement.
insert into campaign_creators (campaign_id, creator_id, agreement_file_path, agreement_sent_at, signed_file_path, signed_at, signed_feedback)
select distinct on (b.campaign_id, bcr.creator_id)
  b.campaign_id, bcr.creator_id, bcr.mou_file_path, bcr.mou_sent_at, bcr.signed_mou_path,
  coalesce(bcr.signed_mou_uploaded_at, bcr.mou_received_at), bcr.signed_mou_feedback
from brief_creators bcr
join briefs b on b.id = bcr.brief_id
where bcr.decision = 'accepted' and b.campaign_id is not null
order by b.campaign_id, bcr.creator_id, bcr.created_at
on conflict (campaign_id, creator_id) do nothing;

-- Invoices already received or paid become invoice rows, keeping the file.
insert into invoices (campaign_id, creator_id, number, issued_on, lines, subtotal, total, status, legacy_file, sent_at, decided_at, decided_by)
select
  b.campaign_id,
  t.creator_id,
  'BEFORE-' || upper(left(replace(t.brief_id::text, '-', ''), 6)),
  coalesce(t.invoice_received_at, bcr.payment_completed_at, now())::date,
  jsonb_build_array(jsonb_build_object(
    'brief_id', t.brief_id, 'title', b.title, 'format', null,
    'videos', coalesce(t.videos, 1), 'fee_per_video', coalesce(t.rate_per_video, 0),
    'amount', coalesce(t.videos, 1) * coalesce(t.rate_per_video, 0))),
  coalesce(t.videos, 1) * coalesce(t.rate_per_video, 0),
  coalesce(t.videos, 1) * coalesce(t.rate_per_video, 0),
  case when bcr.payment_completed_at is not null then 'paid' else 'sent' end,
  t.invoice_link,
  coalesce(t.invoice_received_at, bcr.payment_completed_at, now()),
  bcr.payment_completed_at,
  case when bcr.payment_completed_at is not null then 'migration 0057' end
from brief_creator_tracking t
join brief_creators bcr on bcr.brief_id = t.brief_id and bcr.creator_id = t.creator_id
join briefs b on b.id = t.brief_id
where (t.invoice_received_at is not null or t.invoice_link is not null or bcr.payment_completed_at is not null)
  and not exists (select 1 from invoices i where i.campaign_id = b.campaign_id and i.creator_id = t.creator_id);

insert into payments (invoice_id, amount, method, paid_on, recorded_by)
select i.id, i.total, 'bank_transfer', i.decided_at::date, 'migration 0057'
from invoices i
where i.status = 'paid' and i.decided_by = 'migration 0057'
  and not exists (select 1 from payments p where p.invoice_id = i.id);

-- Every brief now has a campaign. Briefs created by the app before its
-- screens move to campaigns get one of their own, so nothing breaks in
-- between; and a brief can only sit in a campaign of its own brand.
create or replace function public.ensure_brief_campaign()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.campaign_id is null then
    insert into campaigns (brand_id, name, status, owner_email, due_on, requested_at, created_by)
    values (
      new.brand_id,
      left(new.title, 120),
      public.brief_campaign_status(new.origin::text, new.review_status::text, new.shared_at),
      new.owner_email,
      new.deadline::date,
      case when new.origin = 'brand' then now() end,
      coalesce(new.created_by, 'system')
    )
    returning id into new.campaign_id;
  elsif not exists (select 1 from campaigns c where c.id = new.campaign_id and c.brand_id = new.brand_id) then
    raise exception 'A brief must belong to a campaign of the same brand.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- A brand sending or BCN accepting a brief moves its own campaign along
-- (draft -> requested -> live), never back, and never past live.
create or replace function public.follow_brief_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next text := public.brief_campaign_status(new.origin::text, new.review_status::text, new.shared_at);
begin
  update campaigns set status = v_next, requested_at = coalesce(requested_at, case when v_next = 'requested' then now() end)
  where id = new.campaign_id
    and (status = 'draft' and v_next in ('requested', 'live') or status = 'requested' and v_next = 'live');
  return new;
end;
$$;

drop trigger if exists briefs_follow_review on briefs;
create trigger briefs_follow_review
  after update of review_status, shared_at on briefs
  for each row execute function public.follow_brief_review();

drop trigger if exists briefs_ensure_campaign on briefs;
create trigger briefs_ensure_campaign
  before insert or update of campaign_id, brand_id on briefs
  for each row execute function public.ensure_brief_campaign();

alter table briefs alter column campaign_id set not null;

-- ---------------------------------------------------------------------------
-- The rules
-- ---------------------------------------------------------------------------

-- Can this creator invoice this campaign? Every accepted deal has all its
-- videos approved, the agreement is signed, and their invoice details exist.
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
          select count(*) from deliverables d
          where d.brief_id = t.brief_id and d.creator_id = t.creator_id and d.type = 'video' and d.status = 'approved'
        ) < coalesce(t.videos, 1)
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

create or replace function public.guard_invoice_insert()
returns trigger
language plpgsql
as $$
begin
  if not public.creator_can_invoice(new.campaign_id, new.creator_id) then
    raise exception 'Not ready to invoice: every video must be approved, the agreement signed, and PAN, address and bank details on file.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_guard_insert on invoices;
create trigger invoices_guard_insert
  before insert on invoices
  for each row execute function public.guard_invoice_insert();

-- A payment marks its invoice paid; only a sent or approved invoice can be paid.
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
  if new.status = 'paid' then
    update invoices set status = 'paid', decided_at = now(), decided_by = new.recorded_by where id = new.invoice_id;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_apply on payments;
create trigger payments_apply
  after insert on payments
  for each row execute function public.apply_payment();

-- A campaign completes only when no offer is open and every creator on it is
-- paid, or was dropped with a settlement.
create or replace function public.campaign_blockers(p_campaign uuid)
returns table (open_offers integer, unpaid_creators integer, unapproved_videos integer)
language sql
stable
security definer
set search_path = public
as $$
  with deals as (
    select t.*, b.campaign_id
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
    (select coalesce(sum(greatest(coalesce(d.videos, 1) - (
        select count(*) from deliverables v
        where v.brief_id = d.brief_id and v.creator_id = d.creator_id and v.type = 'video' and v.status = 'approved'), 0)), 0)::int
      from deals d where d.offer_state = 'accepted'
        and not exists (select 1 from campaign_creators cc where cc.campaign_id = p_campaign and cc.creator_id = d.creator_id and cc.dropped_at is not null));
$$;

create or replace function public.guard_campaign_completion()
returns trigger
language plpgsql
as $$
declare
  b record;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    select * into b from public.campaign_blockers(new.id);
    if b.open_offers > 0 or b.unpaid_creators > 0 or b.unapproved_videos > 0 then
      raise exception 'Can''t complete yet. Open offers: %. Videos to approve: %. Creators to pay: %.', b.open_offers, b.unapproved_videos, b.unpaid_creators
        using errcode = 'check_violation';
    end if;
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists campaigns_guard_completion on campaigns;
create trigger campaigns_guard_completion
  before update on campaigns
  for each row execute function public.guard_campaign_completion();

-- Until the agreement screens move to campaigns, today's per-brief agreement
-- steps (sent, signed copy uploaded, accepted by BCN) keep the campaign's
-- agreement row in step, so the invoice rule sees a signed agreement.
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
  values (v_campaign, new.creator_id, new.mou_file_path, new.mou_sent_at, new.signed_mou_path,
          coalesce(new.mou_received_at, new.signed_mou_uploaded_at), new.signed_mou_feedback)
  on conflict (campaign_id, creator_id) do update set
    agreement_file_path = coalesce(excluded.agreement_file_path, campaign_creators.agreement_file_path),
    agreement_sent_at = coalesce(excluded.agreement_sent_at, campaign_creators.agreement_sent_at),
    signed_file_path = coalesce(excluded.signed_file_path, campaign_creators.signed_file_path),
    signed_at = coalesce(excluded.signed_at, campaign_creators.signed_at),
    signed_feedback = excluded.signed_feedback;
  return new;
end;
$$;

drop trigger if exists brief_creators_sync_agreement on brief_creators;
create trigger brief_creators_sync_agreement
  after update of mou_file_path, mou_sent_at, signed_mou_path, signed_mou_uploaded_at, mou_received_at, signed_mou_feedback on brief_creators
  for each row
  when (new.decision = 'accepted')
  execute function public.sync_campaign_agreement();

-- ---------------------------------------------------------------------------
-- Campaign totals, for lists and analytics (service role only)
-- ---------------------------------------------------------------------------
create or replace view campaign_stats as
select
  c.id as campaign_id,
  (select count(*) from briefs b where b.campaign_id = c.id)::int as briefs,
  (select coalesce(sum(coalesce(b.videos_wanted, (
      select coalesce(sum(coalesce(t.videos, 1)), 0) from brief_creator_tracking t
      where t.brief_id = b.id and t.offer_state = 'accepted'))), 0)
    from briefs b where b.campaign_id = c.id)::int as videos_needed,
  (select coalesce(sum(coalesce(t.videos, 1)), 0) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::int as videos_placed,
  (select count(*) from deliverables d join briefs b on b.id = d.brief_id
    where b.campaign_id = c.id and d.type = 'video' and d.status = 'approved')::int as videos_approved,
  (select count(distinct t.creator_id) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::int as creators,
  (select count(*) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state in ('offered', 'countered'))::int as open_offers,
  (select coalesce(sum(coalesce(t.videos, 1) * coalesce(t.rate_per_video, 0)), 0) from brief_creator_tracking t join briefs b on b.id = t.brief_id
    where b.campaign_id = c.id and t.offer_state = 'accepted')::bigint as committed,
  (select count(*) from invoices i where i.campaign_id = c.id and i.status = 'paid')::int as creators_paid,
  (select coalesce(sum(i.total), 0) from invoices i where i.campaign_id = c.id and i.status = 'paid')::bigint as paid_amount
from campaigns c;

revoke all on campaign_stats from anon, authenticated;
revoke all on campaign_finance from anon, authenticated;
revoke all on deal_offers from anon, authenticated;

commit;

-- Checks to run after (read only):
-- select status, count(*) from campaigns group by 1;
-- select count(*) from briefs where campaign_id is null;               -- 0
-- select offer_state, count(*) from brief_creator_tracking group by 1;
-- select count(*) from campaign_creators;
-- select status, count(*) from invoices group by 1;
-- select * from campaign_stats;
