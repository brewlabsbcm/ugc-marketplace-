-- ============================================================================
-- Tracks whether a creator has ever set a password, so the app can force it
-- once (right after signup) and then never again — the corrected flow is
-- password-first, like any normal app login, not a fresh magic link every
-- single time a creator returns. A magic link that signs someone straight in
-- is still used nowhere after this; the only email-triggered auth link left
-- is a password-recovery link ("forgot password"), which establishes a
-- session the same way but is meant to be rare, not routine.
--
-- No RLS change needed: `password_set_at` isn't one of the fields
-- guard_creator_review_fields() locks to admin/service-role (status,
-- reviewed_at, reviewed_by, auth_user_id), so a creator's own session can
-- already set it under the existing "creator updates own row" policy.
-- ============================================================================

alter table creators add column password_set_at timestamptz;
