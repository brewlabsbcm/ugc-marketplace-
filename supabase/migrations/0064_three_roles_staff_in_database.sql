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

begin;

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

commit;

-- Read-only check after applying (expect zero rows):
--   select email, role from staff_accounts where role not in ('super_admin','finance_hr','executor');
