# 02. Security

Date: 2026-12-08. Branch: audit/cleanup. Scope: server actions, API routes, middleware, auth, database policies, storage, secrets, dependencies, personal and payout data.
Sources: docs/audit/work/server-audit.md (SV ids), db-audit.md (DB ids), db-usage.md (DU ids), wiring-audit.md (WR ids), rls-test-results.md (local database tests), lead checks.
Rules for this file: every finding has a location, impact and fix. "Not verified" means it cannot be proven without the live project. Nothing here was tested against production. No secret values appear in this file.

## 0. Live holes: none found

Nothing found that is an exposed key, an open table or an unprotected admin route.

- Secrets: no committed key in 909 tracked files and none in git history for Supabase JWT, sb_secret, Resend, Slack, AWS, database URL and GitHub token patterns (pattern scan, not a full entropy scan). Only `.env.example` was ever committed as an env file. A pre-commit hook and a CI secret scan exist (scripts/check-secrets.mjs, .github/workflows/secret-scan.yml).
- No server secret reaches the browser: there is no Supabase client in the browser at all and no secret is used in a client component (server-audit 1d).
- All 108 server actions check the caller inside the action (admin, owner, approved creator, active brand, or public with a rate limit). Owner-only actions (add staff, health, drop creator) are enforced server side.
- Webhooks are verified (Resend Svix HMAC with a 5 minute window; Meta signed_request). Admin cookies use purpose-separated HMAC with constant-time compare.
- Dependencies: 6 advisories, all in the vitest dev chain, not in the shipped app.

Things that could turn into live problems and that only you can check, because they depend on settings that live outside the repository, are listed in section 4.

## 1. Findings, ranked

### Critical
None verified from the repository. One High finding (H1) becomes Critical if `PAYOUT_ENCRYPTION_KEY` is not set in Vercel.

### High

**H1. Payout, PAN and Instagram token encryption fails open to plain text** (SV-01, DB-03, DU-02)
- Location: lib/payoutCrypto.ts:19-31 (no key or wrong length returns the value unencrypted, with only a console line); DB check accepts plain and encrypted forms (supabase/migrations/0052:104-107); used by app/actions/payout.ts:33-35, app/actions/offer.ts:205, app/api/instagram/callback/route.ts:52, app/api/cron/instagram/route.ts:48.
- Impact: if the key is missing, mistyped or rotated wrongly, new bank accounts, PAN numbers, invoice PAN copies and Instagram tokens are stored readable. Unreadable stored values decrypt to an empty string, so an invoice could carry a blank PAN. Whether the key is set in production: Not verified.
- Fix: in production throw when the key is missing or invalid, on save and on read; add a startup and System health check; once scripts/encrypt-payouts.mjs has been run, tighten the DB check to the `enc:v1:` form only; use a separate key for Instagram tokens; add a key id to the prefix for rotation.

**H2. A brand's page receives internal and creator-pay columns** (DU-04, verified by the lead)
- Location: lib/data/brief.ts:646-653 reads `briefs` with `select('*')` on the service role and passes whole rows to the client component components/brand/BrandBriefView.tsx. The comment in the code claims these columns are not readable by a user session, which is true for the database grants but not for this service-role read.
- Impact: `owner_email`, `created_by`, `estimated_pay` (an estimate of creator pay), `max_budget`, `script_link` and `return_note` are serialised into the brand's page and visible in the browser's network tab. This breaks your rule that brands never see creator pay or BCN-internal data. Whether live rows hold values in those columns: Not verified.
- Fix: select an explicit brand-safe column list (the list granted in migration 0046) and type the result as `BrandBrief`. Add a test that no brand-facing query returns a money column.

**H4. A creator can edit their own bank details without raising the "bank changed" flag** (DB-03, DU-06)
- Location: policy on `creator_payout_details` is `for all` (0024:32); `bank_changed_at` is set only by app/actions/payout.ts:38-39. The warning in Payments (lib/data/payments.ts:155) reads it.
- Impact: a hijacked creator session can change account and IFSC through the API and BCN is not warned before paying. This is the classic payout fraud path.
- Test status: reproduced on the local database (rls-test-results.md M-1, tests 1.09 and 1.09b): a creator login updates account number and IFSC and sets `bank_changed_at` to null. The test run rated this Medium; it is High here because the flag is the only control before money moves and H1 may leave the data readable.
- Fix: BEFORE UPDATE trigger that sets `bank_changed_at` whenever bank columns change under a non-service role (or route bank edits through one function); restrict the policy to approved creators; consider locking bank edits while an invoice is open.

**H5. The admin sign-in code is stored in the email log and failure logs** (SV-02)
- Location: subject built at lib/emails/admin.ts:21; sent through lib/email.ts:42-63 which writes the subject to `email_log` (kept 12 months), and on failure to `system_events` and the console (email.ts:56-81).
- Impact: anyone who can read email_log, system_events or Vercel logs within 10 minutes of a sign-in reads a valid second factor. It still needs the password, so it weakens rather than removes the second factor.
- Fix: fixed subject ("Your BCN admin sign-in code"), code only in the body, skip logging for this email, never log its subject.

**H6. The brand password flag very likely never saves, which breaks brand password reset** (DU-01, found by usage audit, spot-checked by the lead; live confirmation needed)
- Location: app/actions/brand-auth.ts:136-141 stamps `brands.password_set_at` using the brand's own session. Migration 0008:69-78 gives brands SELECT only on `brands`; no later migration adds a brand UPDATE policy. A blocked update returns no error and changes 0 rows, so the stamp silently does nothing.
- Impact: app/actions/auth.ts:66-67 refuses a password reset for any brand whose `password_set_at` is empty and returns the generic success message. A brand that forgets its password gets no email. Admin shows "no password"; System health flags it (lib/health/journeys.ts:194).
- Fix: write the stamp with the service role after the session check (the smaller change), then test: create password, sign out, forgot password, reset.
- Test status: confirmed on the local database (rls-test-results.md test 1.45, "brand updates own brands row": ran, 0 rows). The update is accepted and changes nothing, with no error.

**H7. Authorization for almost all data is app code on top of the service role, with no database backstop and no tests** (DU-03)
- Location: 75 files import the service-role client (lib/supabase/admin.ts). Creator and brand reads and writes filter by the id found from the session; the database policies are bypassed.
- Impact: one forgotten filter in a future change is a cross-tenant read or write. The audit found no missing filter in the files read, so this is a design risk, not a present bug.
- Fix: one helper per role that takes the id from the session and builds the query; for the cases listed in db-usage F-ROLE use the user client with the existing policies; add a "other tenant's id is refused" test for every action (Phase 6 definition of done).

**H8. Admin roles are not the roles you decided, and any team member can handle money** (WR-02)
- Location: lib/admin/roles.ts:8 (owner, team only); app/actions/campaign.ts:905,931 (return invoice, record payment use only the session); app/admin/(portal)/payments/export/route.ts:11 (CSV, any role).
- Impact: no HR/finance separation and no "executors see only their own work". Any team member can record a payment as paid, return invoices, see every campaign and every lead.
- Fix: role model decided in Phase 4 (founders, HR with finance, executors), enforced in each action and in each query, with tests per role.

### Medium

- **M1. Public forms have no CAPTCHA; BCN-branded mail can be sent to any address** (SV-03). brand-inquiry.ts:77-78, application.ts:63, brand-auth.ts:73-75. 5 per 10 minutes per IP. Fix: Cloudflare Turnstile on the three forms, per-recipient daily cap, no confirmation mail to unverified addresses.
- **M2. Two SECURITY DEFINER functions, and several helpers, are callable by anyone with the anon key** (SV-04, DB-05; verified by the lead: no revoke exists). `creator_can_invoice` (0057:450, 0062:476), `campaign_blockers` (0063:446), `creator_has_script`, `creator_on_campaign`, `creator_accepted_on_brief`, `is_admin`. With a known uuid an anonymous caller learns whether a creator has bank, PAN and address on file and a campaign's open-offer, unpaid and unapproved counts. Fix: `revoke execute ... from public, anon`; keep authenticated only for helpers that policies call.
- **M3. Account status is not enforced in the database** (DB-02, DU-11, SV-23). No policy or trigger reads `brands.status` or `creators.status`. A self-signup brand (inactive) holds full brand rights once it sets a password; applicants and deactivated users keep database access until their token expires. `loginBlock.ts:19` logs a failed ban without telling the admin (DU-08). Fix: `is_active_brand()` and `is_approved_creator()` checks in write policies; report failed bans to the admin.
- **M4. No admin sign-in alert, although comments and .env.example say there is one** (SV-05). Fix: Slack on every admin login, email to owners for a new IP, or correct the comments.
- **M5. Admin sessions survive a password reset and last 12 hours** (SV-06). staff.ts:112-137, session.ts:84-88. Fix: cutoff on password set, 8 hours for owners, re-enter the code for owner-only actions.
- **M6. Leads, including budgets, are visible to the team role** (SV-07). leads/page.tsx:13. The code elsewhere treats budgets as owner only. Needs your decision.
- **M7. The test-account script can create an owner admin on whichever database .env.local points at** (SV-08). scripts/test-accounts.mjs:104-109. Fix: refuse on the production project. Check that no `[TEST]` staff or brand rows exist live.
- **M8. Rate limiting fails open and does not cover signed-in actions** (SV-09). rate-limit.ts:103-123. Fix: fail closed on login paths; a per-user write limit in the auth helpers.
- **M9. CSP allows inline scripts and any https media; no HSTS in the repo** (SV-10). next.config.mjs:18-70. Fix: nonce or hash-based CSP; add HSTS once the domain is final. Vercel may add HSTS by default: Not verified.
- **M10. Brand JWT can read payment and commercial timestamps; brands and creators can read BCN staff emails and `request_note` on campaigns** (DB-06, DB-07, test M-2). Reproduced locally: a creator on a campaign reads `owner_email`, `created_by` and `request_note`, and the brand's own request text can contain its budget ("Our budget is Rs 80,000..."). 0052:37-55, 0057:99-107. Fix: column-level grants.
- **M11. A creator can insert an application with any status or a fee on a fixed-fee brief** (DB-08). 0032:70. Fix: WITH CHECK `status = 'pending'` and a trigger comparing the fee with `brief_pricing.negotiable`.
- **M12. No database uniqueness on emails** (DB-09). "One email, one role" is app code and racy. Fix: unique functional indexes on `lower(email)`.
- **M13. The database has no admin identity** (DB-10). About 15 `is_admin()` policies are dead; audit columns are free-text emails. Fix: see decision in OPEN-QUESTIONS.md (staff in the database).
- **M14. Status transitions only partly enforced in the database** (DB-11). Unguarded: `creators.status`, admin `deliverables.status`, `invoices.status` (a direct "paid" without a payment), `brief_applications.status`, `brief_creators.decision`, shipping, `brands.status`. Fix: triggers mirroring the campaign guard where rules are firm.
- **M15. A SECURITY DEFINER trigger forges the service role mid-transaction** (DB-12). 0061:18-33, 0062:403-422 set `request.jwt.claim.role`. Safe only while no user can write `brief_creator_tracking`. Fix: explicit bypass flag or a view; retire `commercial_rate`.
- **M16. No way to delete personal data** (DU-12). creator-settings.ts:63-82 closes accounts by status and login ban only. Only Instagram data has a deletion path. The privacy page promises more. Fix: an erase action (anonymise creator, delete payout, address, social, samples, Instagram; keep invoices and payments for tax). Needs your decision.
- **M17. A brand can open the portal without setting a password** (WR-21). lib/auth/current.ts:88-93 versus :75 for creators.
- **M18. Migration state is unknowable and health checks stop at migration 0052** (DB-14). Migrations are applied by hand; no supabase/config.toml. Fix: Supabase CLI migrations with a version table.
- **M19. Closing a creator account has no checks** (WR-03). Covered in 01 and the flow document.
- **M20. A brand can write BCN-only brief columns, including the script link creators receive** (DB-01, test L-3). Moved from High to Medium after the local test: it needs a brand login and creators are not told the link is brand-supplied, but no money moves.
- Location: guard trigger `guard_brief_brand_edit` is a deny-list (0062:61-115), runs on UPDATE only (0020:41); INSERT policy "brand submits own brief for review" (0043:23) checks only a few columns. `script_link` (0063:22), `videos_wanted` (0057:74), `campaign_id` are not covered and have no column privilege limit.
- Impact: a brand login can plant any https link as the script creators are shown after signing (lib/data/scripts.ts:24), skew campaign stats, move briefs between its own campaigns, and set `owner_email` or `created_by` on insert. A self-signed-up brand (inactive but able to set a password, DB-02) has the same reach.
- Fix: replace the deny-list with an allow-list guard on INSERT and UPDATE, as 0052 did for creators; revoke INSERT and UPDATE column privileges on BCN-only columns.
- Test status: reproduced on the local database (rls-test-results.md L-3, tests 1.38 and 1.42): after approval a brand can still change videos_wanted and script_link; on insert it can set owner_email, created_by, returned_at and return_note.

### Low

SV-11 password change needs no current password and other sessions are not revoked; SV-12 cron secret compared with `!==` (use timingSafeEqual); SV-13 sign-out is a state-changing GET; SV-14 unbounded arrays on the public application; SV-15 some lib/data readers fail open when no scope is passed (videos.ts:14-19); SV-16 agreement upload builds a storage path from unvalidated ids; SV-17 creator-supplied agreement link is redirected to without warning; SV-18 brief-references route has no brand status check; SV-19 comments that misdescribe enumeration; SV-20 public client-error endpoint can fill the health page; SV-21 timing differences reveal staff and approved emails; SV-22 dev sign-in code printed when NODE_ENV is misset; SV-24 admin session secret has no strength check, built-in admin emails are in code; SV-25 non-atomic multi-step writes (see 03-code-quality CQ-10); SV-26 Dependabot does not cover GitHub Actions. DB-16 to DB-29: dead objects, unbounded arrays, deliverable edge cases (feedback preset on insert, resubmit allowed on paused campaigns), policy hygiene, missing FKs and indexes, retention periods unset for leads and messages, `brief_target_categories` readable by anon, verified Instagram not bound to the profile, backdated agreement acceptance, `campaign_stats` view owner-run (safe only by revoke), seed re-run overwrites edited labels, bucket settings not updated if a bucket already exists. DU-13 to DU-19: dead schema, migration fallbacks, duplicate setBrandPassword, system_events never purged, storage orphans after failed inserts, duplicate reads, no "last owner" guard.
Local test extras: L-4 several guarantees (creator status, deliverable approval, brief review_status) exist only as BEFORE triggers, so one dropped trigger removes them; L-5 anon and authenticated hold ALL grants including TRUNCATE on every table (staff_accounts, creator_instagram, system_events, email_log, leads rely on default-deny RLS alone; `truncate public.leads` succeeded as anon on the local copy; PostgREST cannot send TRUNCATE, so it is not reachable through the API); L-6 campaign_stats is protected only by a REVOKE repeated in three migrations. Fix for L-5: `revoke all on those tables from anon, authenticated` and `revoke truncate, references, trigger on all tables in schema public from anon, authenticated`.
Full text for each is in docs/audit/work/server-audit.md, db-audit.md and rls-test-results.md.

## 2. Area by area

| Area | Result | Evidence |
|---|---|---|
| RLS on every table | On for all 41 tables. Admin policies depend on `is_admin()`, which is always false because staff are not Supabase users; they are dead. Tables with no policy are service-role only by design | db-audit.md sections 1-2 |
| Creator A against creator B by changing an id | Blocked by policy on every creator table | db-audit.md section 3 |
| Brand A against brand B | Blocked through briefs.brand_id | db-audit.md section 3 |
| Service role key | One `server-only` factory, imported in 75 files. Never in client code | server-audit 2.1, db-usage 1 |
| Admin login | Password hash in env or staff table, emailed 6-digit code, HMAC cookie 12 h, constant-time compare. Gaps: H5, M4, M5 | server-audit 2.2 |
| Staff roles server side | Enforced in actions (add staff, health, drop creator, PAN and bank by role). Gaps: H8, M6 | server-audit 2.3 |
| Input validation | Zod on most actions; hand checks on a few; no `.strict()`; some Zod limits not in the DB | server-audit 2.5, db-audit 5 |
| Uploads | Private buckets, 10 MiB, MIME allow-list and magic bytes, signed URLs 60 s. Video is a pasted link, not an upload | server-audit 2.6 |
| Webhooks | Resend and Meta verified correctly | server-audit 2.7 |
| Public form protection | Honeypot on the inquiry form, per-IP limits. No CAPTCHA (M1) | server-audit 2.8 |
| Open redirects and CSRF | Safe redirect helper; server actions same-origin; sign-out is a GET (SV-13) | server-audit 2.9 |
| Personal and payout data | Bank and PAN encrypted at rest if the key is set (H1). Owners only see bank and PAN. Full decrypted number is sent to the creator's own form (DU-05). No erase path (M16) | server-audit 2.11, db-usage F-STAR |
| Headers | CSP enforced with `unsafe-inline` for scripts; no HSTS in repo (M9) | server-audit 2.12 |
| Dependencies | 6 advisories in vitest dev chain; next 15.5.29 | docs/audit/work/npm-audit.json |

## 3. Tests on a local database

RLS was tested on a throwaway in-memory Postgres (PGlite, real Postgres compiled to WASM) with a Supabase shim, never on the live project. All 63 migrations applied with zero edits. 325 targeted scenarios plus a full matrix of every table against nine actors (anonymous, creator A and B, pending creator, brand A and B, stranger, admin claim, service role) for select, insert, update and delete, run twice (triggers on, and triggers off to isolate what policies alone allow).

Result: 0 cross-tenant reads or writes, 0 anonymous reads beyond the public option lists, 0 brand reads of any money column, 0 creator reads of another creator's row, no anonymous write anywhere, no policy trusting user_metadata or app_metadata. 289 scenarios blocked as expected, 29 informational, 7 unexpected successes (the findings M-1, M-2 and L-1 to L-7 in docs/audit/work/rls-test-results.md, with reproducing SQL).

Not tested (marked UNTESTED in the detail file): PostgREST, GoTrue and the Storage API themselves; anything about the live project (applied migrations, dashboard-made policies, real default grants, pg_cron); owner versus team (app-level only, the database cannot tell them apart); one user with both a creator and a brand row; policy performance. Shim differences that could change results are listed in section 1 of the detail file (for example pgcrypto sits in `public` there, so anon-callable crypto functions are an artefact, not a finding).

## 4. What you need to check outside the repository

These cannot be seen from code. Each one changes the severity above.

1. Vercel: is `PAYOUT_ENCRYPTION_KEY` set, and has scripts/encrypt-payouts.mjs been run? (H1)
2. Vercel: are `CRON_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `SLACK_UPDATES_WEBHOOK_URL`, `UPSTASH_REDIS_REST_*` set? Without Resend every email is a silent no-op.
3. Supabase dashboard: "Allow new users to sign up" and email recovery settings; password policy; recovery link lifetime; JWT expiry. If signups are open, anyone gets an authenticated token.
4. Supabase: which migrations are applied (is 0063 live?), and whether pg_cron runs `purge-old-logs`.
5. Live grants on the two definer functions (M2): `select proacl from pg_proc where proname in ('creator_can_invoice','campaign_blockers');`
6. Whether any `[TEST]` staff, brand or creator rows exist on the live project (M7).
7. HSTS on the live domain.
8. Meta app approval for Instagram verification.
