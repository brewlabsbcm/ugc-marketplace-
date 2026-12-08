# Fix plan

What to keep, refactor or rebuild, in what order, and what each step needs from you. This is a plan, not a commitment: effort figures are estimates from the size of the code, not measured, and every step that depends on one of your answers says which.

Order, as you asked: critical security, then database and permissions, then campaign lifecycle, then panels, then polish. Each step ends with type check, build, tests and a permission test per role, and is committed on its own on `audit/cleanup`. Nothing is merged or pushed to main, and no migration is run against production by me. Migrations are written as files; you run them (or I run them against the staging database from F1 in the open questions).

Effort scale: S under one day, M one to three days, L three to seven days, XL more than a week. These are working days of build plus your testing time not included.

## 1. Verdict per module

Decision: Keep (works, leave), Refactor (right idea, change the structure), Rebuild (replace the logic, reuse what is good in the UI). Label is the current-state label from docs/audit/01-current-state.md.

| Module | Label today | Decision | Why | Effort | Needs |
|---|---|---|---|---|---|
| Public landing and brands pages | Working end to end | Keep, small refactor | Works. Hardcoded stats (D11), own colour palette (D9), meme placeholders (CQ-18) | S to M | D9, D11 |
| Creator application and approval | Working end to end | Keep | Works. Add transition guard on `creators.status` (M14), rejection email (D14) | S | D14 |
| Brand enquiry to brand account | Partial | Refactor | Lead is not linked to the brand (D7); self-signup is outside your decision (D1) | S | D1, D7 |
| Admin sign-in and sessions | Working end to end | Refactor | Custom cookie design is sound (signed, re-checked per request). Fix code in email subject (H5), session lifetime (M5), add alerts (M4) | M | S2, S6, S7 |
| Admin roles | Partial (two roles, UI-only gates) | Rebuild | Four roles with executor scoping do not fit the owner or team model. One `withRole` wrapper replaces about 75 hand-copied guards | L | D2, B1 |
| Server action layer | Working, inconsistent | Refactor | 108 actions in 34 files with copy-pasted guards, result types and password helpers (CQ-03, CQ-11). `campaign.ts` (970 lines) mixes six features | L | none |
| Campaign lifecycle (campaign, offer, journey, deliverable, tracker) | Partial | Rebuild the logic, keep the screens | The rules are spread over four tables and app code, with wrong-order bugs (agreement before acceptance, shipping before signing) and no brand notifications. Database state machines (0060, 0062) are good and stay | XL | B14, D4, L1 to L9 |
| Deals, offers and negotiation | Working end to end | Refactor | Works and is guarded in the database. Merge the four deal tables behind one state machine (B14) and add expiry notices (D13) | L | B14, D13, D16 |
| Usage rights | Missing | Build | No field, no copy, no enforcement (WR-05) | M | D4 |
| Video submission and review | Working end to end (links only) | Refactor | Works for links. Storage is a decision (D3). Dead brand-approval states removed (L8). Revision limit (L1) | M to XL | D3, L1, L8 |
| Invoices and payments | Working end to end | Keep, add | Works, with DB rules for amount and agreed work. Add finance-only gate (D2), TDS and currency (Q-TDS), bank-edit lock (B5) | M | D2, Q-TDS, B5 |
| Dropping, pausing, cancelling, closing | Working end to end | Keep, add | Database rules exist. Add brand notices (D6), reopen reason (L7), creator cancel route (L4) and issues (L6) | M | D6, L4, L6, L7 |
| Email sending | Working, best effort | Rebuild the sending, keep the templates | No outbox, no retry, silent no-op if the key is missing (CQ-12) | M | none |
| Notifications and To do | Partial | Refactor | Derived To do works; gaps in who is told (lifecycle section 10) | M | D18 |
| Admin panel screens | Working, large | Refactor | `CreatorJourney.tsx` is 1127 lines; legacy routes to delete (D12) | L | D12 |
| Creator panel screens | Working | Refactor | Two campaign pages to merge; offer and invoice flows keep | M | D12 |
| Brand panel screens | Working, over-exposed | Refactor | Browser receives estimated pay, max budget and owner email (H2); no notices; settings is a password form (D17) | M | D6, D17 |
| Brand and creator data access | Service role plus app filters | Refactor | No database backstop for most reads (H7). Add tests now; RLS-backed clients for a few cases later (B13) | L | B13 |
| Database schema and RLS | Partial | Refactor by migration | Not a rewrite. Allow-list brand writes (B2), revoke anon on definer functions (M2), status in policies (B4), unique emails (M12), static type (B7), retire price columns (B6), remove dead values (B11) | L | B1, B2, B4, B6, B7, B11 |
| Payout encryption | Fails open | Refactor | Make the key mandatory in production, key id, rotation (S1) | S | S1 |
| Instagram connect and cron | Working code, approval Not verified | Keep | Separate key for tokens (S1 option c) | S | F5 |
| System health | Working | Keep | Extend checks past migration 0052 (M18) | S | B8 |
| Design system and tokens | Partial | Refactor | Tokens in five places, two palettes, lucide in 45 files, 458 px lines, 48 hardcoded hex (CQ-07, D8, D9) | L | D8, D9, D10 |
| Tests, lint, CI | Missing for flows | Build | 200 unit tests all on helpers; no lint config; no permission or transition tests (CQ-01, CQ-02) | L | F1 |
| Scripts | Working | Keep, harden | `test-accounts.mjs` must refuse a production project (M7) | S | none |
| Documentation | Replaced | Build | New CLAUDE.md, coding standards and security rules from the lifecycle and matrix after your answers | S | all of A and B |

## 2. Steps in order

### Step 1. Critical security (before any feature work)
Findings: H1 payout encryption fail-open, H2 brand payload exposure, H4 bank-changed flag, H5 admin code in logs, H6 brand password stamp, M2 anon-callable functions, M7 test-account script, M20 brand writes to BCN-only columns, M17 brand without password.
- Make payout encryption mandatory in production, with a loud failure (S1). Effort S.
- Stop sending `estimated_pay`, `max_budget`, `owner_email` to the brand browser; select explicit columns (H2, B3). Effort S.
- Stamp the brand password flag with the service role after the session check (DU-01 option A, H6). Effort S.
- Trigger for `bank_changed_at` (H4). Effort S.
- Neutral subject for the admin code email; never log it (H5, S2). Effort S.
- Revoke anon and public on the SECURITY DEFINER helpers (M2). Effort S. This needs a production migration (listed below).
- `test-accounts.mjs` refuses the production project (M7). Effort S.
- A brand cannot write the BCN-only brief columns (M20). Effort S, as a trigger or the allow-list in step 2.
Needs from you: S1 (answer), the production checks in S10, and the production migration run. Total about 3 to 4 days.

### Step 2. Database and permissions
- Decide and build staff identity (B1), four roles (D2) and one `withAdmin`, `withCreator`, `withBrand` wrapper with a shared `ActionResult` type. Executors filter to their own work in the query (L).
- A permission test per role per action in the matrix (docs/flows/permissions-matrix.md), run against a local Postgres, not production. Local RLS harness already exists as proof: docs/audit/work/rls-tests/. Effort L.
- Brand allow-list on writes (B2), account status in policies (B4), unique lower(email) indexes (M12), policy on application status and fee (M11). Effort M.
- Remove the `isMissingSchema` fallbacks once the live schema is confirmed at 0063 (D15). Effort M.
- Migration process and regenerated types (B8, CQ-08). Effort M.
Needs: D2, B1, B2, B4, B8, D15, a staging database (F1), the live schema export. About 1.5 to 2 weeks.

### Step 3. Campaign lifecycle
Build the flows in docs/flows/campaign-lifecycle.md end to end, one commit per flow, with the rule enforced in the server action and in the database:
1. Enquiry, lead to brand, brand account (D1, D7). S.
2. Brief request and review (keep, add notices D6). S.
3. Casting: slots, approvals, offers, counters, expiry notices (D13, D16). M.
4. Agreement, shipping, script with the wrong-order guards (P5). M.
5. Video submission, revisions with a limit, approval, brand comments (L1, L8, D3). M to XL depending on D3.
6. Usage rights on brief, offer, agreement and brand view (D4). M.
7. Invoice, payment, TDS and currency (Q-TDS), bank lock (B5), finance-only (D2). M.
8. Drop, pause, cancel, reopen with reason, creator cancel route, issues (L4, L6, L7). M.
9. Merge the deal tables into one state machine (B14) and delete the dead status values (B11, CQ-04). L. Done at the start of this step if you choose B14, because the other flows then use it.
10. Email outbox with retry and notification rules (lifecycle section 10). M.
Needs: D3, D4, D13, D16, L1 to L9, Q-TDS, B5, B14. About 3 to 4 weeks.

### Step 4. Panels
- Admin: split `CreatorJourney.tsx`, delete legacy routes (D12), executor-only views, finance views for HR. L.
- Creator: merge the two campaign pages, account closing rules (D5), offers and earnings with TDS. M.
- Brand: remove self-signup (D1), notices, settings (D17), no commercial data anywhere (H2, B3). M.
- Public: landing stats from data (D11), forms with CAPTCHA (S3). S to M.
Needs: D1, D5, D11, D12, D17, S3. About 2 weeks, overlapping step 3.

### Step 5. Polish
- One tokens file with named themes (D9); inline SVG icon set replacing lucide (D8); the name (D10); no emojis, em dashes or dashed borders; native-script languages in Noto Sans subsets; loading and error states on every page (CQ-17); CQ-16 stale comments; hardcoded support address into one constant (CQ-19). L.
- ESLint config in CI, dependabot for Actions (CQ-02, CQ-20), vitest chain upgrade (CQ-21). S.
- Production readiness: HSTS and stricter CSP (M9), rate limits that fail closed on login (M8), retention (B10), data erase (B12). M.
About 1 to 2 weeks.

Total estimate: 7 to 10 weeks of calendar time with you testing each panel at the end of each step. This is an estimate from file sizes and the number of flows, not a measured figure.

## 3. Migrations planned for production (files only, you decide when they run)

The same M1 to M7 as docs/audit/04-database.md section 6 (proposal). None of these has been written or run.

Note: migration IDs M1 to M7 here and in 04-database.md are not the security findings M1 to M20 in 02-security.md.

| ID | What | Needs | Risk |
|---|---|---|---|
| M1 | Security fixes only, no data change: revoke anon on definer functions, brand write allow-list, `bank_changed_at` trigger, status checks in write policies, unique lower(email) | B2, B4 (the rest is already recommended) | Low to medium. Check for duplicate emails first |
| M2 | Staff in the database; role resolved from the table; audit columns become references | B1, D2 | Medium |
| M3 | Transition triggers for creators, brands, invoices, deliverables, applications; drop unread status values after a data check | B11 | Medium |
| M4 | Columns for the new lifecycle: usage rights, static deliverable type, TDS and currency, lead to brand link | D4, B7, Q-TDS, D7 | Low, additive |
| M5 | Merge the deal tables into `deals` and `deal_events`, backfill, switch, drop old | B14 | High: data copy; rehearse on staging, then a read-only row-count check |
| M6 | Merge messages; notifications outbox | none | Medium |
| M7 | Cleanup: dead tables and columns, remove fallbacks in code, regenerate types | B6, B11, D15 | Low, only after a final check that nothing outside the repo reads them |

Every migration is additive where possible, safe to run twice, with a read-only check at the end, in the style of 0062 and 0063.

## 4. Definition of done for each flow (build run)

1. The rule is in the server action and in the database, not only on the screen.
2. A permission test per role, and a test for each illegal transition, passes.
3. Type check, build, unit tests pass.
4. The notification table in lifecycle section 10 is satisfied for that flow.
5. The flow is walked through by clicking, in the browser, with test accounts on the staging database, by following the emailed links (your rule: test real journeys, not page by page). I give you the exact steps, panel by panel.
6. One commit, with a message that names the flow.

## 5. What I need from you before the build starts

1. Answers to docs/audit/OPEN-QUESTIONS.md. The ones that change what is built first: S1, D2, B1, B2, B5, D3, D4, Q-TDS, B14.
2. A staging Supabase project (F1) and the schema export steps from docs/audit/04-database.md section 8 so I can diff the live schema against the migrations.
3. The production checks in docs/audit/02-security.md section 4 (Vercel env vars, Supabase auth settings, migrations applied, pg_cron, `[TEST]` rows, HSTS, Meta approval).
4. A decision on whether to start the build with the quick security fixes in step 1 on their own, so they can go to production first. Recommended: yes.
