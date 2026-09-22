-- ============================================================================
-- A brand can now edit its own brief's basic details (title, message) — was
-- previously admin/service-role only (see "admins manage briefs" in
-- migration 0008). Scoped the same way brief_creators already lets a brand
-- touch `decision` and nothing else: an RLS policy grants the update, a
-- guard trigger blocks every other column even on a row the policy lets
-- them reach. Brands still cannot add/remove creators, change shortlist
-- decisions, share/delete/duplicate a brief, or touch shared_at/brand_id/
-- created_by/created_at — those stay admin-only actions.
-- ============================================================================

create policy "brand updates own brief details"
  on briefs for update
  using (exists (select 1 from brands where brands.id = briefs.brand_id and brands.auth_user_id = auth.uid()))
  with check (exists (select 1 from brands where brands.id = briefs.brand_id and brands.auth_user_id = auth.uid()));

create function public.guard_brief_brand_edit()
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
  then
    raise exception 'a brand can only edit a brief''s title and message';
  end if;

  return new;
end;
$$;

create trigger briefs_brand_edit_guard
  before update on briefs
  for each row execute function public.guard_brief_brand_edit();
