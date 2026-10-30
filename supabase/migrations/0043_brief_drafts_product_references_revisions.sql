-- ============================================================================
-- Brand brief drafts, product and reference details on a brief, and a
-- history of every video a creator submits (DECISIONS.md, 2026-10-30
-- "Creator and brand flow"). Additive and safe on live data.
--
--   briefs.review_status 'draft'   a brand's brief not sent to BCN yet
--   briefs.product_*               whether creators get the product, and how
--   briefs.reference_links         links the brand points creators/BCN to
--   brief_reference_files          files the brand attached (private bucket)
--   deliverable_revisions          every video submission and BCN's answer
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Drafts. A brand can save a brief without sending it; BCN never sees a
-- draft. The brand can change everything it asked for while the brief is a
-- draft or waiting for BCN, but not once BCN has accepted it.
-- ---------------------------------------------------------------------------
alter table briefs drop constraint if exists briefs_review_status_check;
alter table briefs
  add constraint briefs_review_status_check check (review_status in ('draft', 'pending', 'approved', 'declined'));

drop policy if exists "brand submits own brief for review" on briefs;
create policy "brand submits own brief for review"
  on briefs for insert
  with check (
    exists (select 1 from brands b where b.id = brand_id and b.auth_user_id = auth.uid())
    and origin = 'brand'
    and review_status in ('draft', 'pending')
    and open_for_applications = false
    and shared_at is null
  );

create policy "brand deletes own draft"
  on briefs for delete
  using (
    origin = 'brand'
    and review_status = 'draft'
    and exists (select 1 from brands b where b.id = brand_id and b.auth_user_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Product: does the creator need the brand's product, what is it, how many
-- units, and does it come back. References: links the brand wants BCN and
-- creators to see (files are in brief_reference_files).
-- ---------------------------------------------------------------------------
alter table briefs
  add column product_needed boolean not null default false,
  add column product_details text check (product_details is null or length(product_details) <= 1000),
  add column product_units integer check (product_units is null or product_units > 0),
  add column product_return boolean not null default false,
  add column reference_links text[] not null default '{}';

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

-- ---------------------------------------------------------------------------
-- Files a brand attaches to its brief (product photos, mood boards, ads it
-- likes). Same shape as campaign agreements (migration 0039): a private
-- bucket with no policies, read and written only by the server after it
-- checks the caller is that brand or an admin.
-- ---------------------------------------------------------------------------
create table brief_reference_files (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  path text not null,
  name text not null check (length(name) between 1 and 200),
  size integer not null,
  content_type text not null,
  created_at timestamptz not null default now()
);

create index brief_reference_files_brief_idx on brief_reference_files (brief_id);

alter table brief_reference_files enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brief-references',
  'brief-references',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Every video a creator sends and what BCN said, so a creator sees what
-- changed between versions. Written by a trigger on deliverables, so every
-- path that submits or reviews a video is covered.
-- ---------------------------------------------------------------------------
create table deliverable_revisions (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references deliverables (id) on delete cascade,
  revision integer not null,
  content text not null,
  submitted_at timestamptz not null,
  status text not null,
  feedback text,
  decided_at timestamptz,
  unique (deliverable_id, revision)
);

alter table deliverable_revisions enable row level security;

create policy "creator reads own video history"
  on deliverable_revisions for select
  using (
    exists (
      select 1 from deliverables d join creators c on c.id = d.creator_id
      where d.id = deliverable_revisions.deliverable_id and c.auth_user_id = auth.uid()
    )
  );

create function public.record_video_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.type <> 'video' then
    return new;
  end if;

  -- A new submission (first one, or a resubmission after changes).
  if tg_op = 'INSERT' or new.revision is distinct from old.revision or new.content is distinct from old.content then
    insert into deliverable_revisions (deliverable_id, revision, content, submitted_at, status, feedback, decided_at)
    values (new.id, new.revision, new.content, coalesce(new.submitted_at, now()), new.status, new.feedback, new.admin_decided_at)
    on conflict (deliverable_id, revision) do update
      set content = excluded.content, submitted_at = excluded.submitted_at, status = excluded.status,
          feedback = excluded.feedback, decided_at = excluded.decided_at;
  -- BCN's answer on the current version.
  elsif new.status is distinct from old.status or new.feedback is distinct from old.feedback then
    update deliverable_revisions
      set status = new.status, feedback = new.feedback, decided_at = new.admin_decided_at
      where deliverable_id = new.id and revision = new.revision;
  end if;

  return new;
end;
$$;

create trigger deliverables_record_video_revision
  after insert or update on deliverables
  for each row execute function public.record_video_revision();

-- Today's videos become version 1 of their history (or whatever revision
-- they're on); earlier versions weren't kept before this.
insert into deliverable_revisions (deliverable_id, revision, content, submitted_at, status, feedback, decided_at)
select id, revision, content, submitted_at, status, feedback, admin_decided_at
from deliverables
where type = 'video'
on conflict (deliverable_id, revision) do nothing;
