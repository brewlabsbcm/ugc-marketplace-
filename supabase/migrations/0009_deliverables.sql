-- ============================================================================
-- Tri-party script/video approval: creator submits, admin reviews first,
-- then the brand. Rejection at either step sends it back to the creator —
-- every resubmission restarts the sequence from admin, not from wherever it
-- was rejected. See the 2026-09-07 entry in DECISIONS.md.
--
-- One row per (brief, creator, type) that gets overwritten on resubmission,
-- not a history table — nothing has asked to see past revisions yet, only
-- the current one and a running revision number.
--
-- Creators need to see their own accepted briefs for the first time here —
-- briefs/brief_creators had zero creator-facing policies before this.
-- ============================================================================

create type deliverable_type as enum ('script', 'video');
create type deliverable_status as enum ('pending_admin', 'pending_brand', 'approved', 'rejected');
create type deliverable_rejected_by as enum ('admin', 'brand');

create table deliverables (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  type deliverable_type not null,

  -- The script text, or the video link. One field doing double duty because
  -- the two never coexist on the same row (type decides which it is).
  content text not null check (length(trim(content)) between 1 and 4000),
  revision integer not null default 1,

  status deliverable_status not null default 'pending_admin',
  rejected_by deliverable_rejected_by,
  feedback text check (feedback is null or length(feedback) <= 2000),

  submitted_at timestamptz not null default now(),
  admin_decided_at timestamptz,
  brand_decided_at timestamptz,

  unique (brief_id, creator_id, type)
);

alter table deliverables enable row level security;

-- ---------------------------------------------------------------------------
-- Creator-facing visibility into their own accepted briefs. Additive:
-- existing brand/admin policies on these two tables are untouched — multiple
-- permissive policies for the same command OR together in Postgres.
-- ---------------------------------------------------------------------------

create policy "creator reads own accepted brief_creators"
  on brief_creators for select
  using (exists (select 1 from creators where creators.id = brief_creators.creator_id and creators.auth_user_id = auth.uid()));

create policy "creator reads briefs they're accepted on"
  on briefs for select
  using (
    exists (
      select 1 from brief_creators
      join creators on creators.id = brief_creators.creator_id
      where brief_creators.brief_id = briefs.id
        and creators.auth_user_id = auth.uid()
        and brief_creators.decision = 'accepted'
    )
  );

-- ---------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------

create policy "creator reads own deliverables"
  on deliverables for select
  using (exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid()));

-- pending_admin stays invisible to the brand entirely — that's the whole
-- point of "admin reviews first".
create policy "brand reads cleared deliverables"
  on deliverables for select
  using (
    status <> 'pending_admin'
    and exists (
      select 1 from briefs join brands on brands.id = briefs.brand_id
      where briefs.id = deliverables.brief_id and brands.auth_user_id = auth.uid()
    )
  );

create policy "admins manage deliverables"
  on deliverables for all
  using (public.is_admin() or auth.role() = 'service_role')
  with check (public.is_admin() or auth.role() = 'service_role');

-- ---------------------------------------------------------------------------
-- Creator submits. A script needs only an accepted shortlist spot; a video
-- additionally needs that brief+creator's script already approved — checked
-- here, not just in the app, since the creator's own session talks to
-- Postgres directly and could otherwise skip straight to a video.
-- ---------------------------------------------------------------------------

create policy "creator submits own deliverable"
  on deliverables for insert
  with check (
    exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid())
    and exists (
      select 1 from brief_creators
      where brief_creators.brief_id = deliverables.brief_id
        and brief_creators.creator_id = deliverables.creator_id
        and brief_creators.decision = 'accepted'
    )
    and deliverables.status = 'pending_admin'
    and deliverables.revision = 1
    and deliverables.rejected_by is null
    and (
      deliverables.type = 'script'
      or exists (
        select 1 from deliverables script
        where script.brief_id = deliverables.brief_id
          and script.creator_id = deliverables.creator_id
          and script.type = 'script'
          and script.status = 'approved'
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Updates. RLS here is coarse (just "is this your row"); the trigger below
-- does the real work — which transition is legal, and forcing the fields
-- that come with it rather than trusting whatever the client sends.
-- ---------------------------------------------------------------------------

create policy "creator updates own deliverable"
  on deliverables for update
  using (exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid()));

create policy "brand updates deliverables on its briefs"
  on deliverables for update
  using (
    exists (
      select 1 from briefs join brands on brands.id = briefs.brand_id
      where briefs.id = deliverables.brief_id and brands.auth_user_id = auth.uid()
    )
  );

create function public.guard_deliverable_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owning_creator boolean;
  is_owning_brand boolean;
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  is_owning_creator := exists (
    select 1 from creators where creators.id = old.creator_id and creators.auth_user_id = auth.uid()
  );

  if is_owning_creator then
    if old.status <> 'rejected' then
      raise exception 'not your turn to submit';
    end if;
    if new.brief_id is distinct from old.brief_id
       or new.creator_id is distinct from old.creator_id
       or new.type is distinct from old.type then
      raise exception 'cannot reassign a deliverable';
    end if;
    -- A resubmission restarts the whole sequence from admin, regardless of
    -- who rejected it last.
    new.status := 'pending_admin';
    new.rejected_by := null;
    new.feedback := null;
    new.revision := old.revision + 1;
    new.submitted_at := now();
    new.admin_decided_at := null;
    new.brand_decided_at := null;
    return new;
  end if;

  is_owning_brand := exists (
    select 1 from briefs join brands on brands.id = briefs.brand_id
    where briefs.id = old.brief_id and brands.auth_user_id = auth.uid()
  );

  if is_owning_brand then
    if old.status <> 'pending_brand' then
      raise exception 'not your turn to review';
    end if;
    if new.content is distinct from old.content
       or new.revision is distinct from old.revision
       or new.brief_id is distinct from old.brief_id
       or new.creator_id is distinct from old.creator_id
       or new.type is distinct from old.type then
      raise exception 'a brand cannot edit the submission itself';
    end if;
    if new.status not in ('approved', 'rejected') then
      raise exception 'invalid decision';
    end if;
    new.rejected_by := case when new.status = 'rejected' then 'brand'::deliverable_rejected_by else null end;
    new.brand_decided_at := now();
    return new;
  end if;

  raise exception 'not permitted';
end;
$$;

create trigger deliverables_guard_transition
  before update on deliverables
  for each row execute function public.guard_deliverable_transition();
