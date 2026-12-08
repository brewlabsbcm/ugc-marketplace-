# 03. Code quality

Sources: lead metrics (git grep and wc over tracked files, 2026-12-08), docs/audit/work/server-audit.md section 5, wiring-audit.md sections 2, 6, 7, db-audit.md section 5, db-usage.md. Severity here means cost to change the code safely, not exploitability (security is in 02-security.md).

## 1. Measured results

| Measure | Result |
|---|---|
| Type check | Pass, 0 errors (strict TypeScript) |
| Lint | Not configured at all. No ESLint config, so 11 `eslint-disable` comments in the code disable a linter that does not run |
| Tests | 25 files, 200 tests, all pass. All are unit tests of helpers (lib/*.test.ts). There are no tests for server actions, RLS policies, page flows or permissions. The riskiest code (app/actions/campaign.ts, offers, invoices, payments) has none |
| Build | Pass |
| `any` and suppressions | 2 `any`, 6 `as unknown as` casts, 0 `@ts-ignore`, 0 `@ts-expect-error`. Type discipline is good |
| TODO, FIXME, HACK | 0 |
| Files over 400 lines (app, components, lib) | components/admin/CreatorJourney.tsx 1127; app/actions/campaign.ts 970; lib/data/brief.ts 700; app/actions/brief.ts 623; components/creator/RegisterWizard.tsx 615; components/home/hero3d/HeroRing.tsx 606; lib/data/campaigns.ts 550; components/brand/CreateBriefForm.tsx 543; components/admin/CampaignSheet.tsx 523; components/admin/BriefForm.tsx 519; app/terms and app/privacy pages (legal text, about 420 each). CSS: admin.module.css 2154; brand.module.css 955; creator.module.css 941; campaigns.module.css 824 |
| lucide-react | imported in 45 files |
| Hardcoded hex | 48 in CSS (8 files), 29 in TS (emails and global-error need inline colours) |
| px values other than 1px in CSS | 458 lines |
| Inline `style={{}}` | 45 usages in 27 files |
| Swallowed errors | 32 empty or fallback `catch` blocks |
| `isMissingSchema` fallbacks | 103 to 105 in 38 files (pages show "nothing yet" if a table is missing instead of failing) |
| Admin guard repeated by hand | about 75 times |
| Prototype folders inside the app repo | 6 folders, 178 tracked files, about 36 MB on disk with screenshots |
| Agent and doc clutter | CLAUDE.md did not exist; rules lived in RULES.md and DESIGN_GUIDE.md (moved to docs/_legacy in Phase 0); DECISIONS.md is 173 KB |

## 2. Findings

### High

- **CQ-01 No tests for the code that moves money and statuses.** app/actions/campaign.ts (970 lines: lifecycle, offers, applications, drops, invoices, payments in one file), offer.ts, journey.ts, brief.ts have no tests. DB triggers (0050, 0060, 0062, 0063) have no tests. Impact: every change to the flow can break a rule unnoticed; the owner found many gaps "by clicking" (memory notes). Fix: permission and transition tests per role for each flow (this is the Phase 6 definition of done).
- **CQ-02 Lint does not exist.** `npm run lint` hangs on an interactive prompt. Impact: no automated check for unused code, hooks rules, accessibility. Fix: add ESLint flat config with next/core-web-vitals and typescript-eslint, run it in CI.
- **CQ-03 The same bad patterns get copied.** About 75 hand-copied admin guards, about 20 near-identical `{ ok, message }` result types, 3 password setters with copy-pasted error mapping, 2 `setBrandPassword` actions with different guards (brand-auth.ts:125, brand-settings.ts:20), `revalidateBrief` defined twice. Impact: the next feature will copy one of the copies, and a forgotten guard becomes a hole. Fix: one `withAdmin/withCreator/withBrand` wrapper, one `ActionResult` type, one set of password helpers.
- **CQ-04 Status values that nothing sets keep dead branches alive.** invoices `approved` and `void`; campaigns `draft`; deliverables `pending_brand` and `rejected_by='brand'`; brief_creators.decision `pending`; payments `initiated`, `failed`, `payout`. About 20 read sites depend on them (wiring-audit.md section 5). Impact: readers cannot tell which states are real, so new flows invent new ones. Fix: decide the lifecycle (Phase 4), then delete the dead values from DB and code together.

### Medium

- **CQ-05 Oversized files.** See table. campaign.ts and CreatorJourney.tsx each hold several features; split by feature (campaign lifecycle, offers, applications, drops, invoices, payments).
- **CQ-06 `isMissingSchema` fallbacks hide real errors.** schemaGuard.ts:9-11 turns a missing table or column (including genuine 42703 bugs) into "apply migration 00xx" or an empty list. Fix: remove once production schema is confirmed at the latest migration.
- **CQ-07 Tokens in 5 places and two palettes.** The landing `--lp-*` palette duplicates the colour system with a different accent (#f2802e vs #c4a370). Fix: one tokens file with named theme blocks (needs owner decision).
- **CQ-08 Hand-edited generated types.** lib/database.types.ts says "generated" but has 41 empty `Relationships`, missing functions, optional markers; columns still match the SQL. Fix: regenerate from a real schema and add a CI diff check.
- **CQ-09 Mixed validation.** Some actions use Zod end to end; others hand-check (approvals.ts:42-45, journey.ts:269-270, leads.ts:16). No `.strict()`. Zod-only limits are not mirrored in the DB (db-audit.md section 5). Fix: every action input parsed by a shared Zod schema in lib/schemas.
- **CQ-10 Multi-step writes without a transaction.** updateCreatorProfile category replace, sendOffers, suggestFee rollback, uploadSignedAgreement (file stored before row), profile add-then-remove (server-audit SV-25; db-usage.md). Fix: move to Postgres functions (RPC) where more than one table changes.
- **CQ-11 Many service-role clients per action.** createAdminClient() called repeatedly per request (e.g. deliverable.ts:51,59,60,103,116). Fix: one per request via the wrapper.
- **CQ-12 Email is fire and forget.** No outbox or retry; failures are only a log row and a health event (lib/email.ts, lib/background.ts). A missing RESEND_API_KEY makes every email a silent no-op. Fix: outbox table with retry, or a loud failure when the key is missing in production.
- **CQ-13 Legacy and shadow surfaces still shipped.** /admin/briefs, /admin/briefs/requests, /admin/finance, /admin/action-required, agreements `invoice` kind, "Send to brand for approval" at any stage (gates nothing), two creator campaign pages, redirect-only brand pages.

### Low

- **CQ-14 About 25 unused exports** (shortlistedEmail, paymentCompletedEmail, invoiceSentUpdate, getApplicationsForBrief, listInvoices, resolveAllSystemEvents, and others listed in wiring-audit.md section 6) and unused types.
- **CQ-15 Client-supplied `brandId` passed beside `briefId`** in about 25 admin actions only for revalidation and email text; derive it server side.
- **CQ-16 Stale comments** that contradict code (sign-in alert, "same reply", "password admin originally set", `addManyToShortlist`).
- **CQ-17 Loading and error states** are missing on public and pre-portal pages (login, apply, agreement, create-password, waiting, admin/set-password); there is no Suspense anywhere, so pages wait for all data.
- **CQ-18 Meme placeholders** (content/memes.ts, MemeSlot) and hardcoded landing numbers (1000+ creators, 38 brands, 15 days; LandingHero.tsx:14-16) that are not tied to data, and a logo count of 34 vs the 38 claim.
- **CQ-19 Hardcoded support address** brew@blackcoffee.media in 9 places.
- **CQ-20 Dependabot** covers npm only, not GitHub Actions; actions pinned by tag.
- **CQ-21 Two dev dependencies with advisories** (vitest chain). Dev only.

## 3. Patterns worth keeping

One `server-only` service client; HMAC tokens with purpose separation; database triggers as second line of defence; revoked RPC grants for the money functions; safe redirects; http(s)-only user links; HTML escaping in every email template; CSV formula neutralising; a health probe that checks anonymous access to private tables; strict TypeScript with almost no `any`; Zod schemas shared by form and action.
