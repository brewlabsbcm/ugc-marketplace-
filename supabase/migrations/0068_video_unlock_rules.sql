-- ============================================================================
-- 0068: a creator's first video is sent in order (docs/BCN_PROTOTYPE_PROMPT.md,
-- "Nothing unlocks early"). Mirrors canSubmitVideo in lib/domain/journey.ts.
-- NOT APPLIED by the author. Review, apply to staging first, then live.
-- Additive and safe to run twice.
--
-- A creator session may insert a video only when
--   1. the agreement for the campaign is signed and checked (campaign_creators.signed_at),
--   2. the product has been delivered, when the brief sends one,
--   (The brand script approval switch is stored in brief_plan but not enforced here: no screen lets a
--   brand approve a script yet, so enforcing it would block every video on a brief that turns it on.)
-- Admin and the server (service role) are not held by this: BCN can always
-- record a video it received another way.
--
-- Reverse: drop trigger deliverables_video_unlock on deliverables;
--          drop function public.guard_video_unlock();
-- ============================================================================

begin;

create or replace function public.guard_video_unlock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
begin
  if new.type <> 'video' then
    return new;
  end if;
  if public.is_admin() or auth.role() = 'service_role' or auth.uid() is null then
    return new;
  end if;

  select campaign_id, product_needed into b from briefs where id = new.brief_id;

  if not exists (
    select 1 from campaign_creators cc
    where cc.campaign_id = b.campaign_id and cc.creator_id = new.creator_id
      and cc.signed_at is not null and cc.dropped_at is null
  ) then
    raise exception 'Unlocks when your agreement is signed and checked.';
  end if;

  if coalesce(b.product_needed, false) and not exists (
    select 1 from brief_creators bc
    where bc.brief_id = new.brief_id and bc.creator_id = new.creator_id and bc.shipping_status = 'delivered'
  ) then
    raise exception 'Unlocks when the product has been delivered.';
  end if;

  return new;
end;
$$;

drop trigger if exists deliverables_video_unlock on deliverables;
create trigger deliverables_video_unlock
  before insert on deliverables
  for each row execute function public.guard_video_unlock();

revoke all on function public.guard_video_unlock() from public, anon, authenticated;

-- System health: this migration on the checklist.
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
    'm0068', exists (select 1 from pg_trigger where tgname = 'deliverables_video_unlock'),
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

commit;
