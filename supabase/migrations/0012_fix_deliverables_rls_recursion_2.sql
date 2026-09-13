-- ============================================================================
-- Consolidated, idempotent fix for both RLS recursion bugs (0010, 0011).
-- The earlier attempt at 0011 apparently didn't take effect — this rewrite
-- uses CREATE OR REPLACE and DROP POLICY IF EXISTS throughout, so it's safe
-- to run regardless of exactly which prior statements did or didn't apply.
--
-- Covers both cycles found testing this live:
--   1. briefs' creator policy <-> brief_creators' brand policy (0010)
--   2. deliverables' own insert policy referencing brief_creators (which
--      loops back through briefs) and referencing itself for the
--      approved-script check (0011)
-- ============================================================================

create or replace function public.creator_accepted_on_brief(p_brief_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from brief_creators
    join creators on creators.id = brief_creators.creator_id
    where brief_creators.brief_id = p_brief_id
      and creators.auth_user_id = auth.uid()
      and brief_creators.decision = 'accepted'
  );
$$;

create or replace function public.creator_has_approved_script(p_brief_id uuid, p_creator_id uuid)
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

drop policy if exists "creator reads briefs they're accepted on" on briefs;

create policy "creator reads briefs they're accepted on"
  on briefs for select
  using (public.creator_accepted_on_brief(briefs.id));

drop policy if exists "creator submits own deliverable" on deliverables;

create policy "creator submits own deliverable"
  on deliverables for insert
  with check (
    exists (select 1 from creators where creators.id = deliverables.creator_id and creators.auth_user_id = auth.uid())
    and public.creator_accepted_on_brief(deliverables.brief_id)
    and deliverables.status = 'pending_admin'
    and deliverables.revision = 1
    and deliverables.rejected_by is null
    and (
      deliverables.type = 'script'
      or public.creator_has_approved_script(deliverables.brief_id, deliverables.creator_id)
    )
  );
