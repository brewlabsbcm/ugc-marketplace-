-- ============================================================================
-- Corrects the direction of the script/video workflow. Migration 0009
-- modeled this backwards: in the real process, the creator never authors or
-- submits a script — admin writes one and shares it with the creator, who
-- then shoots a video against that script (plus the product they were
-- shipped) and submits only the video. Admin alone reviews the video;
-- feedback drives revision rounds, approval leads to payout. Nothing in the
-- corrected process has the brand reviewing either one, so the brand's half
-- of the old tri-party flow is removed here too.
--
-- Kept as-is: the deliverables table/enum shape, revision/feedback/
-- rejected_by columns, and the resubmission bookkeeping in the transition
-- trigger — only who may write which type, and whether a brand decision
-- ever happens, changes. A script row is now written straight to `approved`
-- by admin (there's nothing to review — sharing it is the whole action);
-- `pending_brand` and `rejected_by = 'brand'` become unreachable rather than
-- removed, since dropping enum values is its own migration hazard for no
-- real benefit here.
-- ============================================================================

drop policy "creator submits own deliverable" on deliverables;
drop policy "creator updates own deliverable" on deliverables;
drop policy "brand updates deliverables on its briefs" on deliverables;

-- Replaces creator_has_approved_script: a script is never "approved" by
-- anyone now, it's just shared or not.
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
  );
$$;

-- A creator may only ever submit a video, and only once admin has shared a
-- script for that brief. Scripts are admin/service-role-only, already
-- covered by the existing "admins manage deliverables" policy.
create policy "creator submits own video"
  on deliverables for insert
  with check (
    type = 'video'
    and exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid())
    and public.creator_accepted_on_brief(deliverables.brief_id)
    and deliverables.status = 'pending_admin'
    and deliverables.revision = 1
    and deliverables.rejected_by is null
    and public.creator_has_script(deliverables.brief_id, deliverables.creator_id)
  );

create policy "creator resubmits own video"
  on deliverables for update
  using (
    type = 'video'
    and exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid())
  );

-- Transition guard: the brand branch is gone entirely (brand makes no
-- deliverable decisions anymore); the creator branch only ever applies to a
-- rejected video being resubmitted — scripts are never creator-writable so
-- `old.type = 'video'` is really just defense in depth here.
create or replace function public.guard_deliverable_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owning_creator boolean;
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  is_owning_creator := exists (
    select 1 from creators where creators.id = old.creator_id and creators.auth_user_id = auth.uid()
  );

  if is_owning_creator and old.type = 'video' then
    if old.status <> 'rejected' then
      raise exception 'not your turn to submit';
    end if;
    if new.brief_id is distinct from old.brief_id
       or new.creator_id is distinct from old.creator_id
       or new.type is distinct from old.type then
      raise exception 'cannot reassign a deliverable';
    end if;
    new.status := 'pending_admin';
    new.rejected_by := null;
    new.feedback := null;
    new.revision := old.revision + 1;
    new.submitted_at := now();
    new.admin_decided_at := null;
    new.brand_decided_at := null;
    return new;
  end if;

  raise exception 'not permitted';
end;
$$;
