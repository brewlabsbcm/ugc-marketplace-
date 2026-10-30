-- ============================================================================
-- BCN's own price on a brief: what each creator is paid, set by BCN and the
-- only price creators see (Find work). The brand's price — estimated_pay and
-- max_budget on `briefs` — is the brand's ask and stays as the brand sent
-- it. The gap between the two is BCN's margin.
--
-- Its own table rather than a column on `briefs`, so brands can't read it:
-- a brand can read its own `briefs` rows, and RLS can't hide one column from
-- one kind of user. This table has no brand policy at all. Admin reads and
-- writes it through the service role.
--
-- Additive and safe to run on live data. Until it's applied, Find work
-- shows no pay and admin can't set or publish a price.
-- ============================================================================

create table brief_pricing (
  brief_id uuid primary key references briefs (id) on delete cascade,
  -- Whole rupees, per creator.
  creator_pay integer not null check (creator_pay >= 0),
  updated_at timestamptz not null default now()
);

alter table brief_pricing enable row level security;

-- Approved creators read the pay on briefs open in Find work. The `briefs`
-- subquery runs under the creator's own RLS, so a brief's category
-- targeting (migration 0032) applies here too.
create policy "creators read pay on open briefs"
  on brief_pricing for select
  using (
    exists (select 1 from creators c where c.auth_user_id = auth.uid() and c.status = 'approved')
    and exists (
      select 1 from briefs b
      where b.id = brief_pricing.brief_id
        and b.open_for_applications = true
        and b.review_status = 'approved'
    )
  );
