-- ============================================================================
-- Brand-facing share links, and per-creator status on a brief.
--
-- No brand account, no login: a brief's share_token is the only gate on the
-- public /b/[token] page (see app/b/[token]/page.tsx). It's a 256-bit random
-- value, not a sequential id, so it can't be guessed or enumerated.
--
-- briefs.status ('draft' | 'sent', from migration 0005) is repurposed here:
-- it used to mean "we emailed this," now it means "this is visible at its
-- share link." There is no email step anymore — see the 2026-08-31 entry in
-- DECISIONS.md for why sendBrief() was removed rather than kept alongside
-- this. A draft brief's share link resolves to nothing, deliberately, so a
-- token that leaks before publishing doesn't show a half-built pitch.
-- ============================================================================

create extension if not exists pgcrypto;

alter table briefs
  add column share_token text not null unique default encode(gen_random_bytes(32), 'hex');

alter table brief_creators
  add column status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'delivered', 'approved'));
