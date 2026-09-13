
-- ============================================================================
-- Let the service-role client move an application through the pipeline.
--
-- guard_creator_review_fields() only let a write through when public.is_admin()
-- was true, which required auth.uid() to match a row in `admins` — true back
-- when admin sign-in was Supabase Auth. Since the 2026-08-21 admin auth
-- rebuild (see DECISIONS.md), admins have no Supabase session at all: they
-- authenticate against env-var password hashes and reviewCreator() runs on
-- the service-role client. auth.uid() is null there, so is_admin() was
-- always false and every Approve/Reject silently failed with "review fields
-- are set by BCM, not by the creator" — the trigger doing exactly its job
-- against an admin path it no longer knew about.
-- ============================================================================

create or replace function public.guard_creator_review_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.status is distinct from old.status
     or new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
     or new.auth_user_id is distinct from old.auth_user_id then
    raise exception 'review fields are set by BCM, not by the creator';
  end if;

  return new;
end;
$$;
