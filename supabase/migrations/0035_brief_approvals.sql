-- ============================================================================
-- A brand approval request — admin can send one from any stage of a
-- creator's journey ("Send to brand for approval"), carrying whatever link
-- and details are relevant to that stage. The brand sees it in their new
-- Approvals tab and either approves it or requests changes with a note.
--
-- This is a genuinely new flow, not a revival of the brand deliverable
-- review removed in migration 0016 or the shortlist accept/reject removed
-- later — both of those are gone for good. Same RLS shape as
-- 0020_brand_edits_own_brief.sql: a policy grants the brand's own session
-- read + update, a guard trigger locks down which columns and which status
-- values they can actually write.
-- ============================================================================

create table brief_approvals (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,

  stage_label text not null check (length(trim(stage_label)) between 1 and 60),
  link text,
  details text,

  status text not null default 'pending' check (status in ('pending', 'approved', 'changes_requested')),
  brand_note text,

  created_at timestamptz not null default now(),
  responded_at timestamptz
);

alter table brief_approvals enable row level security;

create policy "brand reads own brief approvals"
  on brief_approvals for select
  using (
    exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_id and br.auth_user_id = auth.uid()
    )
  );

create policy "brand responds to own brief approvals"
  on brief_approvals for update
  using (
    exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_id and br.auth_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from briefs b join brands br on br.id = b.brand_id
      where b.id = brief_id and br.auth_user_id = auth.uid()
    )
  );

create function public.guard_brief_approval_brand_edit()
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
    or new.brief_id is distinct from old.brief_id
    or new.creator_id is distinct from old.creator_id
    or new.stage_label is distinct from old.stage_label
    or new.link is distinct from old.link
    or new.details is distinct from old.details
    or new.created_at is distinct from old.created_at
  then
    raise exception 'a brand can only respond to an approval request, not edit it';
  end if;

  if old.status != 'pending' then
    raise exception 'this approval request has already been responded to';
  end if;

  if new.status not in ('approved', 'changes_requested') then
    raise exception 'a brand can only approve or request changes';
  end if;

  return new;
end;
$$;

create trigger brief_approvals_brand_edit_guard
  before update on brief_approvals
  for each row execute function public.guard_brief_approval_brand_edit();
