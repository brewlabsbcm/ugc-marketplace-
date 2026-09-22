-- ============================================================================
-- A submitted video and one actually under admin review used to be the same
-- instant — `status` goes straight to `pending_admin` on submission (see
-- migration 0009's submit trigger), and the 3-stage tracker (Submitted ->
-- Admin review -> Approved) showed "Admin review" as already current the
-- moment a creator hit submit, with Approve/Reject available immediately.
-- Admin never explicitly marked anything "under review" — this column adds
-- that missing action without touching `status`/RLS/the Action Required
-- queue at all: `status = 'pending_admin'` still means "needs admin
-- attention" exactly as before, this just adds a persisted marker for
-- whether that attention has actually started.
-- ============================================================================

alter table deliverables add column admin_review_started_at timestamptz;
