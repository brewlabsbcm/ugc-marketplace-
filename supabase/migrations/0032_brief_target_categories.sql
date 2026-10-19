-- ============================================================================
-- Category targeting for Opportunities: admin can restrict a brief to one
-- or more categories (or leave it open to all, the default). A mismatched
-- creator doesn't just get auto-rejected after applying — the brief is
-- invisible to them in Opportunities in the first place, and the database
-- itself refuses the application if they somehow try anyway (not just a
-- UI restriction, same "RLS is the real boundary" approach as the rest of
-- this table's policies).
-- ============================================================================

create table brief_target_categories (
  brief_id uuid not null references briefs (id) on delete cascade,
  category_id uuid not null references categories (id) on delete cascade,
  primary key (brief_id, category_id)
);

create index brief_target_categories_brief_idx on brief_target_categories (brief_id);

alter table brief_target_categories enable row level security;

-- Non-sensitive — which categories a (visible) brief targets isn't
-- sensitive the way pricing or contact info is. Same "world readable"
-- shape as the `categories` option list itself (migration 0001).
create policy "target categories are world readable"
  on brief_target_categories for select using (true);

create policy "admins manage brief target categories"
  on brief_target_categories for all
  using (public.is_admin() or auth.role() = 'service_role')
  with check (public.is_admin() or auth.role() = 'service_role');

-- A creator needs to read their own category tags to know whether a brief
-- matches them — this table (migration 0006) was admin-only until now.
create policy "creator reads own categories"
  on creator_categories for select
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

-- Tighten brief visibility: open + approved is no longer sufficient on its
-- own — a brief with target categories set must also match at least one of
-- the creator's own categories. A brief with zero rows in
-- brief_target_categories is open to every category (unrestricted,
-- matching every brief's behavior before this migration).
drop policy "creator reads open briefs" on briefs;
create policy "creator reads open briefs"
  on briefs for select
  using (
    open_for_applications = true
    and review_status = 'approved'
    and (
      not exists (select 1 from brief_target_categories btc where btc.brief_id = briefs.id)
      or exists (
        select 1
        from brief_target_categories btc
        join creator_categories cc on cc.category_id = btc.category_id
        join creators c on c.id = cc.creator_id
        where btc.brief_id = briefs.id and c.auth_user_id = auth.uid()
      )
    )
  );

-- Same rule at application time, not just visibility — a category
-- mismatch is a hard block on the insert, not something a creator could
-- route around with a crafted request. Also closes a gap this policy had
-- regardless of categories: it never checked review_status at all, only
-- open_for_applications (migration 0029 tightened the SELECT policy the
-- same way but missed this one).
drop policy "creator applies to open briefs" on brief_applications;
create policy "creator applies to open briefs"
  on brief_applications for insert
  with check (
    exists (
      select 1 from creators c
      where c.id = creator_id and c.auth_user_id = auth.uid() and c.status = 'approved'
    )
    and exists (
      select 1 from briefs b
      where b.id = brief_id and b.open_for_applications = true and b.review_status = 'approved'
    )
    and (
      not exists (select 1 from brief_target_categories btc where btc.brief_id = brief_applications.brief_id)
      or exists (
        select 1
        from brief_target_categories btc
        join creator_categories cc
          on cc.category_id = btc.category_id and cc.creator_id = brief_applications.creator_id
        where btc.brief_id = brief_applications.brief_id
      )
    )
  );
