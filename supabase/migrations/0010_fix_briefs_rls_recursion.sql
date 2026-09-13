-- ============================================================================
-- Fixes "infinite recursion detected in policy for relation briefs", hit
-- immediately when testing 0009 live.
--
-- The cycle: briefs' new creator-facing policy (0009) checks brief_creators
-- via a plain correlated subquery; brief_creators' existing brand policy
-- (0008) checks briefs right back the same way. Postgres has to evaluate
-- every permissive policy on a table for any access to it, regardless of
-- which role is actually asking — so that pair of raw subqueries forms a
-- real cycle, not a hypothetical one.
--
-- Same fix this schema already uses for admins/is_admin(): move the cross-
-- table check into a security definer function. Internally it reads
-- brief_creators as the function owner, which isn't subject to
-- brief_creators' RLS, so the brand policy there never re-fires and the
-- cycle breaks — exactly why is_admin() can safely be called from a policy
-- on the very table (admins) whose policy calls it.
-- ============================================================================

drop policy "creator reads briefs they're accepted on" on briefs;

create function public.creator_accepted_on_brief(p_brief_id uuid)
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

create policy "creator reads briefs they're accepted on"
  on briefs for select
  using (public.creator_accepted_on_brief(briefs.id));
