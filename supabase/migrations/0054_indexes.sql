-- ============================================================================
-- 0054: indexes for the lookups every page makes (2026-11-13 review).
-- Additive and safe to run more than once. Without these, each of these
-- reads scans the whole table, which is fine at today's size and slow at
-- thousands of rows. The row-level security policies use most of them too:
-- "brand reads own ..." joins brands on auth_user_id for every row checked.
-- ============================================================================

-- Who is signed in: every brand page and every brand RLS check.
create index if not exists brands_auth_user_idx on brands (auth_user_id);

-- One email, one role (lib/emailUse.ts) and the forgot-password lookup.
create index if not exists brands_contact_email_idx on brands (lower(contact_email));
create index if not exists creators_email_idx on creators (lower(email));

-- A brand's briefs; briefs waiting for BCN.
create index if not exists briefs_brand_idx on briefs (brand_id, created_at desc);
create index if not exists briefs_review_idx on briefs (review_status) where review_status in ('pending', 'draft');

-- A creator's campaigns (the primary key starts with brief_id, so lookups
-- by creator scan without this).
create index if not exists brief_creators_creator_idx on brief_creators (creator_id);

-- Videos and scripts by campaign and creator, and the review queues.
create index if not exists deliverables_brief_creator_idx on deliverables (brief_id, creator_id);
create index if not exists deliverables_waiting_idx on deliverables (status) where status in ('pending_admin', 'pending_brand');

-- Brand sign-offs by brief, and those still waiting.
create index if not exists brief_approvals_brief_idx on brief_approvals (brief_id, created_at desc);
create index if not exists brief_approvals_pending_idx on brief_approvals (created_at) where status = 'pending';

-- Filtering creators by category in admin and matching briefs to creators.
create index if not exists creator_categories_category_idx on creator_categories (category_id);

-- A creator's history in admin.
create index if not exists brief_events_creator_idx on brief_events (creator_id, created_at desc) where creator_id is not null;
create index if not exists email_log_creator_idx on email_log (creator_id, created_at desc) where creator_id is not null;
