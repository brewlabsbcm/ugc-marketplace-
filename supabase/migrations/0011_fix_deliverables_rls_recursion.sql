-- ============================================================================
-- Fixes "infinite recursion detected in policy for relation deliverables",
-- hit immediately when testing a real script submission after 0010.
--
-- Different cycle than 0010's: this one is self-referential. The insert
-- policy's "video needs an approved script" check queries deliverables
-- from within deliverables' own policy — any access to a table evaluates
-- that table's policies, including a subquery inside one of its own
-- policies, so this was always going to recurse once actually exercised.
--
-- Same fix as 0010: move the self-check into a security definer function,
-- which reads deliverables as the function owner and isn't subject to
-- deliverables' own RLS, so nothing re-fires.
-- ============================================================================

drop policy "creator submits own deliverable" on deliverables;

create function public.creator_has_approved_script(p_brief_id uuid, p_creator_id uuid)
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
      or public.creator_has_approved_script(deliverables.brief_id, deliverables.creator_id)
    )
  );
