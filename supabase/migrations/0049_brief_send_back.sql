-- ============================================================================
-- Sending a brand's request back to them before accepting it.
--
-- A brief a brand sends lands in admin's Briefs → Requests. If BCN has
-- questions about the requirements first, it sends the brief back with a
-- note: the brief goes back to the brand's drafts (review_status 'draft'),
-- with `return_note` and `returned_at` set so the brand sees what BCN asked
-- and admin still sees it under Requests as "With the brand". When the
-- brand sends it again it returns to Requests, and the server clears both.
--
-- Only BCN sets these (service role). The guard trigger below stops a brand
-- session changing them; brands read them through the server (their brief
-- reads use the service role since migration 0046), and the column grants
-- from 0046 don't include them, so creators can't read them.
-- ============================================================================

alter table briefs
  add column returned_at timestamptz,
  add column return_note text check (return_note is null or char_length(return_note) <= 2000);

-- Brand requests BCN already accepted were never marked shared with the
-- brand, so the brand saw none of their creators (its read of
-- brief_creators needs shared_at, migration 0014). Accepting now sets it;
-- this fixes the ones accepted before.
update briefs
set shared_at = coalesce(shared_at, now())
where origin = 'brand' and review_status = 'approved' and shared_at is null;

-- Same function as migration 0043, plus the two new columns in the list a
-- brand can't touch.
create or replace function public.guard_brief_brand_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.brand_id is distinct from old.brand_id
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at
    or new.shared_at is distinct from old.shared_at
    or new.origin is distinct from old.origin
    or new.open_for_applications is distinct from old.open_for_applications
    or new.owner_email is distinct from old.owner_email
    or new.returned_at is distinct from old.returned_at
    or new.return_note is distinct from old.return_note
  then
    raise exception 'a brand can only edit a brief''s title and message';
  end if;

  -- The only status move a brand makes: sending its draft to BCN.
  if new.review_status is distinct from old.review_status
    and not (old.review_status = 'draft' and new.review_status = 'pending')
  then
    raise exception 'a brand can only send its draft to BCN';
  end if;

  -- What the brand asked for is fixed once BCN has accepted the brief.
  if old.review_status not in ('draft', 'pending') and (
    new.deliverables is distinct from old.deliverables
    or new.creators_needed is distinct from old.creators_needed
    or new.videos_needed is distinct from old.videos_needed
    or new.max_budget is distinct from old.max_budget
    or new.estimated_pay is distinct from old.estimated_pay
    or new.content_format is distinct from old.content_format
    or new.deadline is distinct from old.deadline
    or new.required_platform is distinct from old.required_platform
    or new.product_needed is distinct from old.product_needed
    or new.product_details is distinct from old.product_details
    or new.product_units is distinct from old.product_units
    or new.product_return is distinct from old.product_return
    or new.reference_links is distinct from old.reference_links
  ) then
    raise exception 'BCN has accepted this brief, so ask BCN to change what it asks for';
  end if;

  return new;
end;
$$;

-- System health: this migration on the checklist (0048's function, one
-- more key).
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
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
