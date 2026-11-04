-- ============================================================================
-- 0045: nobody can create their own creator record (security audit C-1).
--
-- The "creator creates own row" policy (0001) only checked
-- auth_user_id = auth.uid(). Any signed-in user, including a brand or
-- someone who signed up through Supabase Auth directly with the public
-- key, could insert a creators row with status 'approved' and skip BCN's
-- review: then accept the agreement, see Find work and apply.
--
-- The app never used that policy: applications (app/actions/application.ts)
-- and imports insert with the service role. So the policy goes, and a
-- trigger refuses any insert made from a user's own session even if a
-- policy like it is added again later.
-- ============================================================================

drop policy if exists "creator creates own row" on creators;

-- Not security definer: current_user must be the caller's role. Requests
-- through the Supabase API run as anon or authenticated; the service role
-- and the SQL Editor (postgres) are unaffected.
create or replace function public.guard_creator_insert()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'creator records are created by BCN';
  end if;
  return new;
end;
$$;

drop trigger if exists creators_guard_insert on creators;
create trigger creators_guard_insert
  before insert on creators
  for each row execute function public.guard_creator_insert();
