-- ============================================================================
-- Brands can now submit a brief request of their own, not just receive ones
-- admin creates. A brand-submitted brief starts `review_status = 'pending'`
-- and is invisible to creators (open_for_applications forced false, RLS
-- `with check` below) until admin approves it — at which point it behaves
-- exactly like an admin-created brief: admin builds a shortlist and/or
-- marks it open for Opportunities, same as always.
--
-- `origin`/`review_status` default to 'admin'/'approved' so every existing
-- and future admin-created brief is unaffected — this is purely additive.
-- ============================================================================

alter table briefs
  add column origin text not null default 'admin' check (origin in ('admin', 'brand')),
  add column review_status text not null default 'approved' check (review_status in ('pending', 'approved', 'declined'));

-- A brand may insert a brief for its own brand_id, but only in the "needs
-- review" shape — it cannot insert itself as already approved, already
-- shared, or already open to creators.
create policy "brand submits own brief for review"
  on briefs for insert
  with check (
    exists (select 1 from brands b where b.id = brand_id and b.auth_user_id = auth.uid())
    and origin = 'brand'
    and review_status = 'pending'
    and open_for_applications = false
    and shared_at is null
  );

-- The existing "brand reads own briefs" policy (migration 0014) requires
-- shared_at is not null, so a brand's own pending/declined submission would
-- otherwise be invisible to the brand that submitted it. Additive/OR'd with
-- every other select policy on this table.
create policy "brand reads own submitted briefs"
  on briefs for select
  using (
    origin = 'brand'
    and exists (select 1 from brands b where b.id = brand_id and b.auth_user_id = auth.uid())
  );

-- Hardens migration 0020's brand-edit guard trigger, which enumerates
-- protected columns by name (a deny-list) rather than allow-listing
-- title/message. `open_for_applications` (added in 0025, after this
-- trigger was written) was never added to that deny-list, meaning a brand
-- could already have flipped it on their own brief via a crafted request
-- past the app's own updateBriefAsBrand schema, since RLS — not the
-- server action — is this app's real boundary. Replaced wholesale to also
-- cover origin/review_status/open_for_applications.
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
    or new.review_status is distinct from old.review_status
    or new.open_for_applications is distinct from old.open_for_applications
  then
    raise exception 'a brand can only edit a brief''s title and message';
  end if;

  return new;
end;
$$;
