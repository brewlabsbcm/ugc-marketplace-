# Audit progress

Branch: audit/cleanup (from overhaul/platform at tag pre-audit). Backup of ignored/untracked files: C:\Users\dhruv\Desktop\UGC-backup-pre-audit (outside repo).

## Status

- [x] Phase 0: safety net
- [x] Phase 1: audit (01, 02, 03, 04, BCN-Platform-Report.docx, BCN-Database.docx; Word export checked)
- [x] Phase 2: flows (flows/BCN-Flows.html, BCN-Flows.md, BCN-Flows.docx, 22 diagrams)
- [x] Phase 3: cleanup (3 commits on audit/cleanup; log in docs/audit/DELETIONS.md; typecheck, 200 tests and build pass)
- [x] Phase 4: platform definition (docs/flows/campaign-lifecycle.md, docs/flows/permissions-matrix.md, docs/audit/OPEN-QUESTIONS.md)
- [x] Phase 5: fix plan (docs/audit/05-fix-plan.md)
- [ ] STOP: give owner summary, open questions, fix plan

## Phase 0 notes

- Working tree was clean at start. Tag pre-audit set on 29093af.
- No CLAUDE.md existed in the repo. The rule files were RULES.md and DESIGN_GUIDE.md; both moved to docs/_legacy/. DECISIONS.md, README.md, SITEMAP.md stay until Phase 3.
- Other things that steer behaviour: see section below.

## Phase 1 checks run by the lead (results)

- Typecheck (tsc --noEmit): PASS, no errors (docs/audit/work/typecheck.txt).
- Tests (vitest): 25 files, 200 tests, all pass (docs/audit/work/tests.txt). Coverage not measured. No tests exist for server actions, RLS or flows (to confirm in 03).
- Lint: NOT CONFIGURED. `npm run lint` runs `next lint` and asks to create an ESLint config interactively; no .eslintrc or eslint.config exists. So lint was not run.
- Build (next build) with dummy Supabase env: PASS, exit 0 (docs/audit/work/build.txt). Dummy env was used so the build could not reach the live project.
- npm audit: 6 findings, all in the vitest dev-dependency chain (vitest 2.1.9 critical, tinypool critical, vite high, esbuild/vite-node/@vitest/mocker moderate). Dev only, not shipped. next 15.5.29 is on the 15.x line (latest 16.5.1).
- Git history secret scan (Supabase JWT, sb_secret, Resend, Slack tokens/webhooks, AWS, DB URLs, GitHub tokens, Instagram tokens): 0 hits. The only file ever committed that looks like an env file is .env.example. Limitation: pattern-based, not a full entropy scan. Not verified: secrets in other forms.
- Live Supabase schema: NOT accessible. Anon key is refused on the API schema endpoint (401, "only service_role"); policies/functions/triggers need a direct DB connection. The service role key was deliberately not used against production. Everything database-related is "from repo only" until the owner exports the live schema (steps in 04-database.md).
- No local Postgres/Docker/Supabase CLI. RLS is being tested on in-memory Postgres (pglite) with a Supabase shim in the scratchpad; results in docs/audit/work/rls-test-results.md.
- BCN_AUDIT_BRIEF.md referenced in the owner's second message does not exist in the repo or home folder; the pasted brief (saved in CLAUDE.md) is used as the rules.

## Agents launched (output files in docs/audit/work/)

- db-audit.md (DB structure and RLS from migrations)
- server-audit.md (actions, API, auth, secrets)
- wiring-audit.md (routes, UI, wiring, design rules)
- prototypes-review.md, docs-review.md (DONE)
- rls-test-results.md (pglite RLS tests)
- db-usage.md (every query, flows, N+1, transactions)

## Published

- Wireframe flow page (private artifact): https://claude.ai/artifact/HQ6JBZtWf542LCgwT6Pj9i
- Word files: docs/audit/BCN-Platform-Report.docx (310 pages incl. appendices), BCN-Database.docx (69 pages), BCN-Flows.docx (33 pages). All three opened and exported through Word. The report must be rebuilt at the end because legacy docs moved to docs/_legacy (spec-report.json paths).

## State at the stop (Run 1 finished)

- All of Phases 0 to 5 are done and committed on audit/cleanup. Nothing pushed, nothing merged, no production access.
- Waiting for the owner's answers to docs/audit/OPEN-QUESTIONS.md. Run 2 (Phase 6) must not start before that.
- Run 2 order: update docs/flows/* with the answers; write the new CLAUDE.md, coding standards and security rules from those docs only; build per docs/audit/05-fix-plan.md (security first), one commit per flow; list production migrations; give test steps per panel.
- Not verified, needs the owner: live Supabase schema (export steps in 04-database.md section 8), Vercel env vars, Supabase auth settings, which migrations are applied, Meta app approval, Resend domain, Slack webhook. BCN_AUDIT_BRIEF.md does not exist; the pasted brief in CLAUDE.md was used.

## Prototype task (2026-12-08)

Source of truth: docs/BCN_PROTOTYPE_PROMPT.md. Three clickable prototypes built in docs/prototypes/ (open index.html): Admin, Creator, Brand, plus coverage.html and conflicts.html (26 conflicts, 16 questions). Skill used: redesign-prototype (chosen by the owner), adapted for an app. No app code, database or env changes. Scripted click-throughs at 390 and 1440 pass, no horizontal overflow, no em dashes, emojis, dashed borders or raw colours outside shared/tokens.css.
Status: STOPPED, waiting for the owner to approve the prototypes and answer the questions. Do not start building until then.
Not committed: docs/BCN_PROTOTYPE_PROMPT.md and docs/prototypes/ are untracked on audit/cleanup.

## Design direction task (2026-12-09)

Source: docs/BCN_DESIGN_DIRECTION_PROMPT.md, Cal file at docs/DESIGN-cal.md (the brief said docs/design/CAL_DESIGN.md, which does not exist), accent #f2802e.
Done: the three prototypes restyled (light and dark, motion, shadcn-style components, command menu for admin), current vs new view with nine rebuilt-from-code screens (docs/prototypes/compare.html, current/), design-system.html, design-report.html (deviations, shadcn gaps, technical consequences, design guideline files with proposed edits).
Not done on purpose: no edits to design guideline files, no app code, no database, no env, landing pages untouched, nothing committed.
Status: STOPPED, waiting for the owner to approve the look and answer the six decisions at the end of design-report.html. Do not start building the real app.
Not committed: docs/prototypes/ (including current/ and the new pages) is untracked on audit/cleanup.

## Triage task (2026-12-09)

Source: owner asked to compare every audit finding and fix-plan item with docs/BCN_PROTOTYPE_PROMPT.md and the prototypes. Output: docs/audit/06-triage-vs-prototypes.md (A still needed, B replaced by new flows, C conflicting, 9 owner questions). Branch audit/triage-vs-prototypes, PR open, not merged.
Then docs/BCN_BUILD_PROMPT.md arrived. Build NOT started: its safety rule says stop if .env.local points at production. .env.local points at the single Supabase project that memory and the audit record as live since 2026-11-14 (no staging project exists, audit F1). Waiting for the owner.
