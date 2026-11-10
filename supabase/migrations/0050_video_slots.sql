-- ============================================================================
-- More than one video per creator on a brief: Video 1, Video 2, ... each
-- with its own link, review, brand approval and version history, and each
-- with its own script if BCN wants one (otherwise Video 1's script covers
-- them all).
--
-- `slot` numbers a creator's videos (and scripts) on a brief, from 1. Every
-- existing row becomes slot 1, so nothing already submitted changes. The
-- one-per-creator rule becomes one per creator per slot. How many slots a
-- creator has is the brief's `videos_needed`.
--
-- A creator still can't move their video to another slot: the guard
-- trigger's "cannot reassign" check now covers `slot` too. Insert rules are
-- unchanged (a creator can submit once any script has been shared).
-- ============================================================================

alter table deliverables
  add column slot smallint not null default 1 check (slot between 1 and 20);

-- Drop the old one-per-type unique constraint, whatever it was named.
do $$
declare
  con record;
begin
  for con in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.deliverables'::regclass
      and c.contype = 'u'
      and (
        select array_agg(a.attname::text order by a.attname::text)
        from pg_attribute a
        where a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      ) = array['brief_id', 'creator_id', 'type']
  loop
    execute format('alter table deliverables drop constraint %I', con.conname);
  end loop;
end;
$$;

alter table deliverables
  add constraint deliverables_one_per_slot unique (brief_id, creator_id, type, slot);

-- Same function as migration 0016, with `slot` added to what a creator
-- can't change on resubmission.
create or replace function public.guard_deliverable_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owning_creator boolean;
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  is_owning_creator := exists (
    select 1 from creators where creators.id = old.creator_id and creators.auth_user_id = auth.uid()
  );

  if is_owning_creator and old.type = 'video' then
    if old.status <> 'rejected' then
      raise exception 'not your turn to submit';
    end if;
    if new.brief_id is distinct from old.brief_id
       or new.creator_id is distinct from old.creator_id
       or new.type is distinct from old.type
       or new.slot is distinct from old.slot then
      raise exception 'cannot reassign a deliverable';
    end if;
    new.status := 'pending_admin';
    new.rejected_by := null;
    new.feedback := null;
    new.revision := old.revision + 1;
    new.submitted_at := now();
    new.admin_decided_at := null;
    new.brand_decided_at := null;
    return new;
  end if;

  raise exception 'not permitted';
end;
$$;

-- System health: this migration on the checklist (0049's function, one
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
    'm0050', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'deliverables' and column_name = 'slot'),
    'creator_self_insert_closed', not exists (select 1 from pg_policies where tablename = 'creators' and policyname = 'creator creates own row'),
    'briefs_hidden_from_anon', not has_table_privilege('anon', 'public.briefs', 'select'),
    'brand_price_hidden', not has_column_privilege('authenticated', 'public.briefs', 'max_budget', 'select'),
    'buckets_private', not exists (select 1 from storage.buckets where id in ('agreements', 'brief-references') and public)
  );
$$;

revoke all on function public.system_health_checks() from public, anon, authenticated;
grant execute on function public.system_health_checks() to service_role;
