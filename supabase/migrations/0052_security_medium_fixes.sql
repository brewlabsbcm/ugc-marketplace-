-- ============================================================================
-- Security audit, Medium and Low findings (SECURITY_AUDIT_REPORT.md).
--
-- M-2: a brand (or a creator) calling the database directly, outside the
--      website, could read every column of brief_creators on its briefs:
--      what BCN pays the creator (commercial_rate, including rates imported
--      from the Mastersheet), BCN's internal notes, and the agreement links
--      and file paths. A user session now reads only the progress columns.
--      The website reads the rest with the service role after checking who
--      is asking (lib/data/brief.ts, lib/data/deliverable.ts).
--
-- M-1: the creators guard was a deny-list (status, review fields, login),
--      so a creator could change their own rate_band, email, phone, name,
--      source and more through the API. It is now an allow-list: a
--      creator's own session may change only the profile fields the
--      creator portal edits (app/actions/profile.ts) and the
--      password-set stamp (app/actions/creator-settings.ts). Anything else
--      needs the service role, i.e. BCN through the admin.
--
-- L-8: email_log and brief_events kept recipient emails and activity
--      forever. purge_old_logs() deletes email log rows after 12 months
--      and activity after 24 months, run daily by pg_cron where it's
--      available (Supabase: Integrations → Cron). The privacy policy says
--      the same.
--
-- L-2: signing out of admin ends that person's sessions everywhere
--      (admin_session_cutoffs).
--
-- L-5: bank account and PAN numbers can be stored encrypted.
-- ============================================================================

-- M-2 -----------------------------------------------------------------------
-- Column grants: brief_id, creator_id and decision are what the RLS policies
-- on other tables look up; the rest is the journey's progress, which the
-- brand dashboard and the creator portal show.
revoke select on brief_creators from anon, authenticated;
grant select (
  brief_id,
  creator_id,
  decision,
  created_at,
  decided_at,
  commercials_agreed_at,
  mou_sent_at,
  signed_mou_uploaded_at,
  mou_received_at,
  finalized_at,
  shipping_status,
  shipping_tracking,
  shipped_at,
  delivered_at,
  completed_at,
  payment_completed_at,
  video_due_date
) on brief_creators to authenticated;

-- M-1 -----------------------------------------------------------------------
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

  -- Everything except the fields a creator edits themself must stay as is.
  if (to_jsonb(new) - array['bio', 'category_id', 'content_styles', 'languages', 'password_set_at'])
     is distinct from
     (to_jsonb(old) - array['bio', 'category_id', 'content_styles', 'languages', 'password_set_at']) then
    raise exception 'only BCN can change that on a creator record';
  end if;

  -- The password stamp can be set, not cleared or moved back.
  if old.password_set_at is not null and new.password_set_at is distinct from old.password_set_at then
    raise exception 'only BCN can change that on a creator record';
  end if;

  return new;
end;
$$;

-- L-2 -----------------------------------------------------------------------
-- Admin sessions are signed cookies, not stored, so signing out on one
-- browser left a copied cookie working for up to 12 hours. Signing out now
-- records the time here, and any admin session issued before it is refused
-- (lib/admin/sessionCutoff.ts). Service role only.
create table if not exists admin_session_cutoffs (
  email text primary key check (email = lower(email)),
  signed_out_at timestamptz not null default now()
);
alter table admin_session_cutoffs enable row level security;
revoke all on admin_session_cutoffs from anon, authenticated;

-- L-5 -----------------------------------------------------------------------
-- Bank account and PAN numbers are encrypted by the app before they're
-- saved (lib/payoutCrypto.ts), as 'enc:v1:…'. The format checks from 0024
-- still apply to a plain value, and an encrypted one is let through.
alter table creator_payout_details drop constraint if exists creator_payout_details_account_number_check;
alter table creator_payout_details drop constraint if exists creator_payout_details_pan_number_check;
alter table creator_payout_details
  add constraint creator_payout_details_account_number_check
    check (account_number ~ '^[0-9]{9,18}$' or account_number ~ '^enc:v1:[A-Za-z0-9+/=]{40,200}$'),
  add constraint creator_payout_details_pan_number_check
    check (pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$' or pan_number ~ '^enc:v1:[A-Za-z0-9+/=]{40,200}$');

-- L-8 -----------------------------------------------------------------------
create or replace function public.purge_old_logs()
returns void
language sql
security definer
set search_path = public
as $$
  delete from email_log where created_at < now() - interval '12 months';
  delete from brief_events where created_at < now() - interval '24 months';
  delete from rate_limit_hits where window_start < now() - interval '1 day';
$$;

revoke all on function public.purge_old_logs() from public, anon, authenticated;
grant execute on function public.purge_old_logs() to service_role;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'purge-old-logs';
  perform cron.schedule('purge-old-logs', '30 21 * * *', 'select public.purge_old_logs()');
exception when others then
  raise notice 'pg_cron not available (%). Turn on Cron in Supabase, then run this block again.', sqlerrm;
end;
$$;

-- System health: this migration on the checklist (0051's function, one
-- more key and one more check).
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
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'creator_rates_hidden', not has_column_privilege('authenticated', 'public.brief_creators', 'commercial_rate', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
