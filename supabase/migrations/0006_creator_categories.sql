-- ============================================================================
-- Admin-managed, many-to-many categories. A creator can now carry more than
-- one category, and admin can add or remove them independently of whatever
-- the creator originally picked at application time.
--
-- creators.category_id is untouched deliberately: it stays the creator's
-- own pick, still written by the application form and their own profile
-- editor (app/actions/application.ts, app/actions/profile.ts). Nothing on
-- the creator-facing side changes. creator_categories is the separate,
-- admin-owned set that the admin views, filters, and briefs actually read
-- from going forward — seeded once below from each creator's own pick, so
-- admin starts from where creators already are rather than from empty.
-- ============================================================================

create table creator_categories (
  creator_id uuid not null references creators (id) on delete cascade,
  category_id uuid not null references categories (id) on delete cascade,
  primary key (creator_id, category_id)
);

alter table creator_categories enable row level security;

-- No creator-facing policy, same pattern as admin_notes/briefs — this is an
-- admin classification, not something a creator reads or writes about
-- themselves. Admin access goes through the service-role client.
create policy "admins manage creator categories"
  on creator_categories for all
  using (public.is_admin())
  with check (public.is_admin());

insert into creator_categories (creator_id, category_id)
select id, category_id from creators where category_id is not null
on conflict do nothing;
