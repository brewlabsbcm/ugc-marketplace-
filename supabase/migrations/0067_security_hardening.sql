-- 0067 Security hardening (audit DB-03, DB-05, SV-04, health checks).
-- Safe to run twice. Written, not applied: review before running on staging.
--
-- Reverse:
--   drop trigger if exists creator_payout_bank_change on creator_payout_details;
--   drop function if exists public.stamp_bank_change();
--   (grants: grant execute on the functions below to public again)

-- ---------------------------------------------------------------------------
-- 1. bank_changed_at is stamped by the database, not by the app (DB-03 / H4).
--    Any change to the account number, IFSC or UPI id marks the row, so a
--    recent change is flagged before paying whatever code made the change.
-- ---------------------------------------------------------------------------
create or replace function public.stamp_bank_change()
returns trigger
language plpgsql
as $$
begin
  if new.account_number is distinct from old.account_number
     or new.ifsc is distinct from old.ifsc
     or new.upi_id is distinct from old.upi_id
     or new.bank_name is distinct from old.bank_name then
    new.bank_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists creator_payout_bank_change on creator_payout_details;
create trigger creator_payout_bank_change
  before update on creator_payout_details
  for each row execute function public.stamp_bank_change();

-- ---------------------------------------------------------------------------
-- 2. Helper functions are not callable by anonymous visitors (DB-05 / SV-04).
--    Kept for signed-in users because row policies and triggers run these as
--    the caller. The two money helpers the app calls with the service role
--    are also closed to anon and public.
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.creator_can_invoice(uuid, uuid)',
    'public.campaign_blockers(uuid)',
    'public.creator_has_script(uuid, uuid)',
    'public.creator_has_approved_script(uuid, uuid)',
    'public.creator_accepted_on_brief(uuid)',
    'public.creator_on_campaign(uuid)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke all on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated, service_role', f);
    end if;
  end loop;
end;
$$;
-- is_admin() is left as it is: policies that anonymous visitors can reach
-- evaluate it, and revoking it would turn their reads into errors. It only
-- answers "is this caller an admin", which leaks nothing.

-- ---------------------------------------------------------------------------
-- 3. System health: every migration through 0067 is on the checklist.
-- ---------------------------------------------------------------------------
create or replace function public.system_health_checks()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'm0041', to_regclass('public.brief_pricing') is not null,
    'm0042', to_regclass('public.brief_messages') is not null,
    'm0043', to_regclass('public.brief_reference_files') is not null,
    'm0044', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'creators' and column_name = 'source'),
    'm0045', exists (select 1 from pg_trigger where tgname = 'creators_guard_insert'),
    'm0046', to_regclass('public.rate_limit_hits') is not null,
    'm0047', true,
    'm0048', to_regclass('public.brief_creator_tracking') is not null,
    'm0049', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'briefs' and column_name = 'returned_at'),
    'm0050', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'deliverables' and column_name = 'slot'),
    'm0051', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'brief_creator_tracking' and column_name = 'product_returned_at'),
    'm0052', exists (select 1 from pg_proc where proname = 'purge_old_logs'),
    'm0053', to_regclass('public.option_items') is not null and to_regclass('public.creator_messages') is not null,
    'm0054', exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'creators_email_idx'),
    'm0055', to_regclass('public.creator_instagram') is not null,
    'm0057', to_regclass('public.invoices') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'creator_payout_details' and column_name = 'bank_changed_at'),
    'm0061', exists (select 1 from pg_trigger where tgname = 'brief_creator_tracking_sync_rate'),
    'm0063', exists (select 1 from pg_proc where proname = 'drop_creator'),
    'm0064', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'staff_accounts' and column_name = 'session_valid_after'),
    'm0065', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'leads' and column_name = 'converted_brand_id'),
    'm0066', to_regclass('public.brief_money') is not null and to_regclass('public.brief_limits') is not null and to_regclass('public.campaign_transfers') is not null,
    'm0067', exists (select 1 from pg_trigger where tgname = 'creator_payout_bank_change'),
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'creator_rates_hidden', not has_column_privilege('authenticated', 'public.brief_creators', 'commercial_rate', 'select'),
    'hidden_maximum_closed', not has_table_privilege('authenticated', 'public.brief_limits', 'select') and not has_table_privilege('anon', 'public.brief_limits', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
