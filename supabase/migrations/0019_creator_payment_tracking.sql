-- ============================================================================
-- Payment as the final campaign-lifecycle milestone — a tracker only, not
-- payout infrastructure. The actual payout-details feature (bank/UPI info,
-- a payout method) was fully removed from this app (migration 0018); this
-- is deliberately just a timestamp admin stamps once a creator has actually
-- been paid outside the platform, same lightweight pattern as
-- commercials_agreed_at / shipped_at / completed_at (migration 0014) — no
-- amount, no method, nothing that resembles the removed feature.
-- ============================================================================

alter table brief_creators add column payment_completed_at timestamptz;
