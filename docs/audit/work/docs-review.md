# Docs review (read-only)

Docs are evidence, not truth. "Stale" judgements are cheap checks against `package.json`, `vercel.json`, `app/`, `lib/`, `supabase/migrations/` (63 migrations, 0001 to 0063) and git. Where I could not tell: "Not verified".

## 1. Inventory

| Path | Size | Date (in doc / mtime) | What it claims | Stale vs code? |
|---|---|---|---|---|
| `DECISIONS.md` | 173,515 B, 864 lines | entries 19 Aug to 30 Nov 2026 | Append-only log. "Open" list (7 items, all Aug-Sep) then Closed entries. Newest at bottom | Open list is stale (see section 4). Closed entries mutually contradict in places (append-only, later ones correct earlier). Header links `PROJECT_REPORT.md`, `RULES.md` at root: broken (moved to `docs/archive/`, `docs/_legacy/`) |
| `README.md` | 2,483 B | 30 Nov | Stack: Next.js 15, Supabase, Resend, Slack, Vercel; run commands; folder map; "Read before changing: RULES.md, DESIGN_GUIDE.md" | Links to `./RULES.md`, `./DESIGN_GUIDE.md` broken since Phase 0 (now `docs/_legacy/`). `prototype/` described as the single prototype; five other prototype folders not mentioned. Matches `package.json` (next ^15.5.29) |
| `SITEMAP.md` | 5,988 B | "as on 16 November", mtime 30 Nov | Every route and who reaches it; middleware table; access enforcement | Largely matches `app/` tree (checked admin/creator/brand portal folders). Says admin `/dashboard` and `/inbox`; nav labels are Home/To do. Does not list `/brand/videos` as nav: it lists it. `/admin/briefs*` listed as "older lists" (still exist). Not verified route by route |
| `CLAUDE.md` (temp) | 2,400 B | 8 Dec | Engagement rules, plus "Decisions made so far": four panels, brand accounts only from admin, enquiries arrive in admin, four admin roles, stack list, design rules | Owner-stated. Conflicts with code on brand sign-up (`/brand/signup` exists, `SITEMAP.md`), roles (`lib/admin/roles.ts` has two), Cloudflare Stream (absent) |
| `docs/audit/PROGRESS.md` | 708 B | 8 Dec | Phase checklist | Current |
| `docs/GO_LIVE.md` | 24,768 B | 14 Nov | Runbook: move DB to Mumbai, new Vercel project, Instagram app, CRON_SECRET, move night. Banner says ON HOLD, went live on Tokyo DB | Banner right: `vercel.json` has `regions: ["hnd1"]` (Tokyo). Env var table matches `.env.example` names. Whole body is a plan not done |
| `docs/INSTAGRAM_SETUP.md` | 8,676 B | 14 Nov | Brief for a helper to set up Meta app; scopes `instagram_business_basic`, `instagram_business_manage_insights`; callback URLs; vars | Matches routes `app/api/instagram/*`, `app/instagram-data-deletion`. Whether Meta approval happened: Not verified |
| `docs/PLATFORM_REVIEW.md` | 15,597 B | 13 Nov | Full review: brands/creators/admin gaps, DB, Instagram, code hotspots, launch plan, scale, ideas, pending list | Partly done since (per-brief page, invoices, indexes 0054, RLS rewrite 0056, brand Videos). Says service role used in 56 files vs RULES "two places": not re-counted |
| `docs/QA_TEST_CASES.md` | 5,788 B | 13 Nov | Toast and error test cases for [TEST] accounts (E/C/B/A/P series) | Pre-dates campaigns/offers; B7 "Approvals approve/ask for changes" and A7 steps are the old model. Stale for new flows |
| `docs/REBUILD_STATUS.md` | 6,692 B | 30 Nov | Checklist of the 14 Nov rebuild: migrations 0057-0063 status, admin/creator/brand items, unchecked leftovers | Newest status doc. Unchecked: run 0063, roster paging in DB, earnings by FY, brand sign-up form rebuild, messages/activity tabs on campaign |
| `docs/PRD.pdf` | 200,251 B, 6 pp | 16 Oct 2026 | Product requirements. Extracted via PyMuPDF (see section 5) | Very stale: Next.js 14, 36 migrations, creator-paid-brief model, brand "Creator Status" read-only, admin approvals; no campaigns/offers/invoices |
| `docs/workflow.pdf` | 245,874 B, 6 pp | 16 Oct 2026 | End-to-end per-creator journey (commercials, MOU, shipping, script, video, completion, payment), brand approval loop, admin map, 11 notification emails | Very stale: pre-campaign model, pre-Slack, pre-deal/negotiation |
| `docs/archive/HANDOVER_GUIDE.md` | 9,554 B | pre-13 Nov | How code is organised, running, adding a field/page; "magic link" auth, admin URL | Stale (auth model, routes, structure) |
| `docs/archive/PAGE_CONTENT_MAP.md` | 28,231 B | 13 Nov | Page-by-page copy and features, quoted. Copy tables incl. Bricolage Grotesque headings | Stale: routes `/creator/payouts`, `/brand/home`, old landing |
| `docs/archive/PROJECT_REPORT.md` | 12,672 B | "last updated 2026-08-19" | Summary, phases, current state, data model, brand/tone, technical approach | Stale: says brand accounts "Section 1" alongside "brands do not hold accounts"; no campaigns |
| `docs/archive/SECURITY_AUDIT_REPORT.md` | 42,241 B | 3 Nov, remediation 10 Nov | 45/100 score at audit; C-1, H-1..H-4, M-1..M-10, L-1..L-8; most Fixed by 10 Nov | Remediation table is the live part. Findings text predates later changes. M-9 "accepted for now" later superseded by Instagram verification. Not re-verified |
| `docs/_legacy/RULES.md` | 11,221 B | rewritten 16 Nov, mtime 30 Nov | Standing rules: product shape, rules in DB, strict input, code, authorization, design, motion, copy, process | Mostly consistent with code; says "lucide-react is what the remaining icons use" which contradicts DECISIONS 2026-11-14 "no icon library" (45 files still import lucide) |
| `docs/_legacy/DESIGN_GUIDE.md` | 22,665 B | 13 Nov | Tokens, type, motion, components | Stale: dark-only, gold accent `#c4a370`, Bricolage/Hanken/JetBrains Mono; DECISIONS 2026-10-23/26 moved portals to landing theme (orange #F2802E, Newsreader + Schibsted). `prototype/docs/brand.html` calls the gold palette "retired" |
| `supabase/README.md` | 11,622 B | 14 Nov | Create project, run migrations in order, Resend SMTP, admin login | Stale: lists migrations 0001-0014 and 0053 only (63 exist); "magic link" for creators/admins; "two migrations" intro |
| `prototype*/README.md` | 2.2 KB (prototype), 1.6 KB (admin), 1.4 KB (creator) | 13-14 Nov | How to open each prototype, what the tabs show | `prototype-brand`, `-brand-ideas`, `-journey` have no README |
| `prototype*/docs/*.html` | see prototypes-review.md | 13-15 Nov | Audit, plan, questions per prototype | Evidence; see `prototypes-review.md` |

## 2. Rules in force according to the docs (condensed; sources: `docs/_legacy/RULES.md`, `DECISIONS.md`, prototypes)

### Product and money visibility
- BCN is a managed UGC network; BCN sits between brands and creators; they never deal directly; no marketplace features (DECISIONS 2026-08-19; RULES).
- A brand never sees creator pay, fees, campaign budget, margin or payout; remove money columns in the query, not on screen (RULES; `prototype-brand/docs/audit.html`; DECISIONS 2026-11-16).
- A creator never sees what the brand pays, other creators' pay, or the brand's side of a thread (RULES).
- One money number on a campaign for the brand (what the brand pays BCN); creators paid per deal; margin computed not typed (DECISIONS 2026-11-16). One optional creator budget on campaign, BCN-only; over budget warns, does not block; no max budget, no estimated pay (DECISIONS 2026-11-30).
- Data shape: brand > campaign > briefs > deal per creator; money lives on the deal (videos and statics, each times fee) (RULES; DECISIONS 2026-11-14, 2026-11-30).
- Payment 15 days from invoice; review "usually 48 hours" are public promises (landing; PLATFORM_REVIEW section 9).

### Roles and access
- Roles: Owner and Team (DECISIONS 2026-11-30; `lib/admin/roles.ts`). Dhruv and Nupur are permanent owners. Team does not see PAN, GSTIN, bank; only owners add admins, see System health, drop a creator.
- One email, one role across admin/brand/creator (DECISIONS 2026-11-13). One login page for all; admin keeps own password + emailed 6-digit code (DECISIONS 2026-11-11, 2026-11-14).
- Creators who are rejected or close account lose login; rejoin only through BCN (DECISIONS 2026-11-13).
- Brands: only BCN adds/removes or deactivates; brand sign-up starts inactive until BCN activates (DECISIONS 2026-11-10; prototype-brand).
- RLS is the boundary for creators and brands; admin runs on service role with admin session check as the boundary (RULES).

### Workflows
- Offer, counter, final offer, accept; nothing committed until creator accepts; every step stored in `deal_offers` (DECISIONS 2026-11-14). Offers expire (48 h answer window, `app/actions/campaign.ts`).
- Joining a brief is only by accepting an offer or BCN accepting an applicant; shortlisting is only a shortlist (DECISIONS 2026-11-16).
- One agreement, one invoice, one payment per creator per campaign; invoice only when all videos approved, agreement signed, details complete; payment equals invoice; campaign completes only with a live campaign, an agreed creator, all approved, all paid; cancel only before anyone agreed; pause/resume; reopen (DECISIONS 2026-11-14, 2026-11-16, 2026-11-30).
- BCN approval of a video is final; brand sees it on submit and can comment (DECISIONS 2026-11-16). (Earlier: brand approves every video, 2026-11-06.)
- Script is written/shared by BCN as a full link; creators never write a script (DECISIONS 2026-09-14, 2026-11-16).
- Slots per brief; any number can apply; last agreed closes applications; waiting applicants stay until BCN closes (DECISIONS 2026-11-30).
- Owners can drop an agreed creator recording what is owed (0 allowed) (DECISIONS 2026-11-30).
- Team updates go to Slack, not email; creators and brands get emails (DECISIONS 2026-11-12). Reminders by daily cron (offers closing, agreement unsigned after 3 days, work due) (DECISIONS 2026-11-30; `lib/data/reminders.ts`).
- Deleting a brief or removing a creator is refused once an offer is out, work agreed or video sent (DECISIONS 2026-11-16).

### Design
- No emojis, no em dashes, no dashed/dotted borders, no pill selectors (use `OptionTile`/`MultiSelect`), tokens only, languages in native script via `--font-indic`, lists 10 per page, details in panels, toasts via `lib/toast.ts` (Sileo), every page works at 390 px, back link on inner pages, branded emails (RULES).
- No icon library; real platform logos; no shadcn/Tailwind; Radix primitives where needed (DECISIONS 2026-11-14) (contradicted by RULES legacy text and code).
- Name: "blackcoffee network", short "BCN" (DECISIONS 2026-11-13).
- Reduced-motion respected; kill GSAP timelines on unmount; no scroll jacking (RULES).
- Admin dark, creator light by default (prototype-creator Q6, not recorded as decided).
- Pages do not explain themselves; subtitles removed (DECISIONS 2026-11-30).

### Security
- RLS on every table; System health reads private tables as a visitor to prove closed; payout/bank/PAN encrypted (`PAYOUT_ENCRYPTION_KEY`), owner-only; CSP enforced; HSTS; safe redirects; links http(s) only; uploads checked by bytes; rate limits per IP/account; no public email lookup; secret check pre-commit (DECISIONS 2026-11-04, 11-10, 11-12, 11-13; SECURITY_AUDIT_REPORT remediation).
- Every action checks caller; downloads via short-lived signed URLs.

### Process
- Rules enforced in DB and action, not on the screen; state changes through one path; try the illegal path; retire the old flow; walk journeys as each role and follow emailed links (RULES; memory notes agree).
- Strict input: parse, never clean; Zod defined once in `lib/schemas/`.
- No mock data in app code; test records named `[TEST]` and cleaned up; migrations run by hand in SQL editor, safe to run twice, code must not ship ahead of migration (RULES).
- Adding a dependency needs a DECISIONS entry; docs describe what exists; push to `main` only when typecheck, tests, build pass (RULES). Note: CLAUDE.md for this engagement forbids pushing to main.

## 3. Genuine owner intent (business rules, not engineering convention)
Seeds for the new approved design. Source in brackets.
1. BCN runs the network; brands and creators never contact each other; BCN is the only voice, brand comments pass through BCN (DECISIONS 2026-08-19, `prototype-brand/docs/start.html`).
2. "BCN can pay a creator 5K and charge the brand 6K": brands never see creator fees, budget per creator or margin; creators never see brand price (`prototype-brand` notes; user instruction in DECISIONS 2026-10-30 "brand budget vs creator cost and margin removed at the user's request").
3. Brands: only BCN adds or removes brands; a brand cannot deactivate itself; brand sees little: campaigns, who works on it, videos, optional creator approvals (`prototype-brand/docs/audit.html`; DECISIONS 2026-11-14/16). BCN decides per creator whether the brand approves them first (2026-11-16).
4. BCN approval of a video is final; brand sees it at submit and may comment (DECISIONS 2026-11-16; Dhruv).
5. A campaign has one optional budget for creators (BCN-only); one price from the brand; margin computed; no max budget/estimated pay (DECISIONS 2026-11-30; prototype-journey decided "as recommended").
6. A deal per creator (videos and statics each with own fee); a new brief only for different creative; negotiation with required reason; final offers; nothing committed until accepted (DECISIONS 2026-11-14).
7. One agreement, invoice and payment per creator per campaign; platform builds invoice; strict unlock; bank transfer, record UTR; "within 15 days" (DECISIONS 2026-11-14).
8. Campaign completes only when everyone is paid or dropped; cancel only before anyone agreed; pause freezes offers (DECISIONS 2026-11-16).
9. Slots per brief, first come via offers; any number can apply; owners may drop creators and record what is owed (DECISIONS 2026-11-30).
10. Creators who leave rejoin only via BCN; rejected creators hear nothing by email; no ratings or private notes on applicants (user request, DECISIONS 2026-10-30); creator application form stays as is (Dhruv, 14 Nov).
11. Admin sign-in stays password + emailed code; one login page; team updates in Slack; no owner sign-in alert emails (DECISIONS 2026-11-12, 11-14).
12. Money visibility inside BCN: Team sees creator pay and records payments but not PAN/bank (DECISIONS 2026-11-13, 2026-11-30); parked: new admin roles (owner's CLAUDE.md now states four roles: platform owners, business founders, HR with finance, day-to-day executors limited to own work).
13. Landing enquiries arrive in admin (leads) (DECISIONS 2026-10-30; CLAUDE.md). Brand accounts created only from admin (CLAUDE.md) vs public brand sign-up that waits for BCN (DECISIONS 2026-11-10): needs owner ruling.
14. Instagram verification by creator connect (option 1 only); verified numbers beat typed (DECISIONS 2026-11-14; `prototype-admin` hygiene rules).
15. Product shipping and return, per-video slots, statics as deliverables (DECISIONS 2026-11-06, 2026-11-30).
16. Name BCN; no lucide; no shadcn/Tailwind; platform logos; Sileo toasts; 10 per page; details in panels; Back everywhere; aligned tables; lean copy (DECISIONS 2026-11-13/14/30; memory notes).
17. Videos are links (Drive/Instagram/YouTube), no hosting in the product (DECISIONS 2026-08-19, 2026-11-13 "No video storage") (owner's stack names Cloudflare Stream: confirm intent).
18. Parked by Dhruv 30 Nov: TDS, new admin roles, bulk creator invites, agreed deals with no fee.

## 4. Decisions still open (DECISIONS.md "Open" list, and open items elsewhere)

DECISIONS.md `## Open` (lines 9-21, all dated Aug-Sep, never updated):
1. Who approves creators while the full admin panel does not exist (stale: admin panel exists; owners approve; Not verified who).
2. Existing roster onboarding: partially closed (import 2026-11-04, "Invite to platform" 2026-11-04). Bulk invites still parked (2026-11-30). 90 imported creators have no login (`docs/REBUILD_STATUS.md`).
3. Payout model: rate bands vs free quote, split on casting vs delivery, TDS and GST. Partly superseded by deals; TDS/GST handling still open and agreement text promises TDS (`lib/agreement.ts:143`).
4. Verifying payout details: `verified` flag only service role can set; Not verified whether any UI sets it.
5. Portfolio video revisited: uploads would need hosting/transcode provider (Cloudflare Stream is the owner's stated stack; unresolved).
6. Ownership of what shipped: Nupur's review of `feat/phase-1-rebuild` and six dependencies (stale, branch merged long ago).
7. Landing scroll-zoom animation (stale: landing rebuilt 2026-10-23; later entries 2026-09-15 reverted).

Open items recorded elsewhere:
- Audit M-9 follower verification "accepted for now" (SECURITY_AUDIT_REPORT.md); later Instagram connect built but depends on Meta approval.
- `docs/REBUILD_STATUS.md` unchecked: run 0063 live; run read-only checks at end of 0062; click-through offer to pay with [TEST] accounts; reopen then cancel campaign "hcbszbcj"; 12 agreed ARKs deals with no fee; 90 creators without logins; roster DB paging; earnings by financial year; messages/activity tabs on campaign; brand sign-up form rebuild; old addresses redirects.
- Prototype questions never answered in DECISIONS: admin Q1-Q18 (TDS parked; invoice number series; GST 18%; changed-bank warning built; payouts provider later; team emails 9:00 vs Slack), creator Q1-Q7 (agreement summary wording, usage rights per offer, posting on own Instagram, pre-set-up permissions, WhatsApp reminders, light/dark, usual fee), brand Q6-Q8 (creator info shown, quote in portal, colleague logins), brand-ideas 1-4 (approve from email, timeline comments, wrap-up, ask BCN/team).
- `PLATFORM_REVIEW.md` pending list: lawyer rewrite of privacy and terms; Instagram Meta app; RLS `(select auth.uid())` (done as 0056); brand video library (done as Videos); brand colleagues; bulk admin actions; Sentry/uptime; queue for bulk email; end-to-end tests; splitting large files; staging database.
- Hosting region: Mumbai move on hold (DECISIONS 2026-11-14); `vercel.json` stays `hnd1`.
- Legal text: privacy/terms describe features that do not exist; wrong entity naming (`prototype/docs/audit.html`, DECISIONS 2026-11-13).

## 5. Contradictions between docs

1. Brand accounts: DECISIONS 2026-08-19 "Brands do not hold accounts" vs 2026-09-01 real brand accounts vs PROJECT_REPORT (both). Superseded by later entry; archive doc not corrected.
2. Brand creation: CLAUDE.md "Brand accounts are created only from admin"; DECISIONS 2026-09-01 "No self-signup", then 2026-11-10 "Brand sign-ups now wait for BCN" (public form exists), `SITEMAP.md` `/brand/signup`.
3. Brand video approval: DECISIONS 2026-11-06 brand approves every video; 2026-11-16 BCN approval final, brand comments only; RULES "does not approve"; prototype-brand keeps brand gate; `SITEMAP.md` still has `/brand/approvals` ("Creators BCN sent for approval").
4. Brand "Add a brief": prototype-brand removes it; DECISIONS 2026-11-14 builds it; 2026-11-16 BCN accepts first; brand-ideas suggests it as a request.
5. Icons: DECISIONS 2026-11-14 and prototype-admin "no icon library, lucide removed"; legacy RULES text "lucide-react is what the remaining icons use"; `package.json` still has lucide (45 files); REBUILD_STATUS "being removed".
6. Auth: 2026-08-19 "Magic link, no passwords" vs 2026-09-14 password login, 2026-11-04/11 admin password + emailed code; supabase/README and HANDOVER_GUIDE still describe magic link and TOTP.
7. Payout visibility: 2026-08-19 "admins deliberately absent from payout details" vs 2026-11-04 admin sees payout and address; RULES rewritten 2026-11-16 acknowledges.
8. Service role: 2026-08-19 "exactly two places" vs PLATFORM_REVIEW "56 files"; RULES removed the rule 2026-11-16.
9. Creator pay: 2026-11-06 "creators paid the brief's creator pay, no agree-the-rate step" vs 2026-11-14 deal per creator with negotiation.
10. Team email: DECISIONS 2026-11-12 Slack only; owner emails for enquiries and sign-in alerts; 2026-11-14 sign-in alert removed; prototype-admin Q17 wants a 9:00 summary email (not recorded as decided).
11. Public email lookup: 2026-11-13 "One email, one role" message on public forms vs same-day "No public email lookup"; QA C3 matches the second.
12. Design tokens: DESIGN_GUIDE (single `styles/tokens.css`, gold, dark only, Bricolage/Hanken/JetBrains) vs DECISIONS 2026-10-23/26 (landing tokens `--lp-*` in `components/home/HomePage.module.css`, 82 uses; orange; Newsreader/Schibsted); `app/layout.tsx` loads four families (Hanken, Bricolage, Newsreader, Schibsted). Owner's rule "all tokens in a single CSS file" is not met.
13. Next.js version: PRD says 14; SECURITY_AUDIT_REPORT audited 14.2.35; code is 15.5.x (`package.json`).
14. Entity naming: PRD "Blackcoffee Creator Network, Blackcoffee Media LLP"; DECISIONS "BCM / Black Coffee Media"; later "blackcoffee network (BCN)"; prototype audit notes BCN appears 140 times and BCM 49 times (13 Nov).
15. TDS: agreement text says BCM deducts TDS (`lib/agreement.ts:143`); admin Q10 asks whether BCN deducts; DECISIONS parks TDS; no TDS field in schema.
16. "Every major step asks first" (DECISIONS 2026-10-30, RULES) vs prototype-admin "Undo instead of Are you sure?".
17. Region: prototype audit said iad1; DECISIONS 2026-11-13 Tokyo hnd1; 2026-11-14 Mumbai planned then on hold.
18. Roles: DECISIONS/`roles.ts` two roles; CLAUDE.md four roles; PLATFORM_REVIEW suggests role per job.
19. README says RULES.md/DESIGN_GUIDE.md at root; they are now in `docs/_legacy/`. DECISIONS and SITEMAP likewise link missing files.
20. Migration state: REBUILD_STATUS 30 Nov says 0063 not run on live and "don't run 0062 again after 0063"; whether live DB has it: Not verified (no production access by rule).

## 6. Stack: docs vs owner's stated stack

Owner's stack (CLAUDE.md): Next.js, TypeScript, CSS Modules, GSAP, Supabase (Postgres, Auth, Storage, RLS), Zod, react-hook-form, Cloudflare Stream, Resend, Vercel.

| Item | Docs say | Code says (evidence) | Match |
|---|---|---|---|
| Next.js | README: Next.js 15 App Router + server actions; PRD: 14; SECURITY_AUDIT: 14.2.35 then 15.5.29 | `package.json` next ^15.5.29, react ^19.2 | yes (PRD stale) |
| TypeScript | tsc used, `npm run typecheck` | typescript 5.9.3 | yes |
| CSS Modules | `.module.css` per component; DESIGN_GUIDE tokens in `styles/tokens.css` | `components/**/**.module.css` (e.g. 2,100-line `admin.module.css` per PLATFORM_REVIEW); global `app/globals.css`; tokens split across `styles/tokens.css`, `components/home/HomePage.module.css`, `globals.css` | yes (tokens not single file) |
| GSAP | DESIGN_GUIDE/RULES: GSAP timelines, `lib/animation/gsapConfig.ts` | `gsap ^3.12.5`; imported in `components/motion/*`, `lib/animation/useReveal.ts`; also `lenis`, `motion` | yes (extra libs) |
| Supabase (Postgres, Auth, RLS) | all docs | `@supabase/ssr`, `supabase-js`; 63 migrations | yes |
| Supabase Storage | PRD: "Storage not currently used"; DECISIONS: private buckets `agreements`, `brief-references` | `app/api/agreements`, `app/api/brief-references` | yes (PRD stale) |
| Zod | `lib/schemas/` shared by form and action | zod ^4.6.7 | yes |
| react-hook-form | DECISIONS 2026-08-19 | react-hook-form ^7.85 with `@hookform/resolvers` | yes |
| Cloudflare Stream | No doc mentions it. DECISIONS: videos are links only; hosting an "open" decision | Nothing in `package.json`, `.env.example`, `next.config.mjs`, `app/`, `lib/` | NO (owner stack item not present) |
| Resend | README, DECISIONS; first used as Supabase SMTP only, later direct | `resend ^6.28.1`, `lib/email.ts`, `app/api/webhooks/resend` | yes |
| Vercel | README, GO_LIVE | `vercel.json` region `hnd1`, crons | yes |
| Not in owner's list but used | README/DECISIONS: Slack webhook, Upstash Redis (optional rate limits), lucide-react, lenis, motion, sileo (toasts), Instagram API (Meta), pg_cron | `package.json`: `@upstash/*`, `lenis`, `motion`, `sileo`, `lucide-react`, `server-only`; vitest for tests | extras |

## 7. PDF text summary (extracted with PyMuPDF; `pypdf` not installed)
- `docs/PRD.pdf` (6 pp, 16 Oct 2026): BCN as a "UGC creator marketplace" for vetted creators; three logins; admin is the hub; roles table; creator, brand, admin feature inventories; data model of 12 tables (`brief_creators` as hub, `brief_approvals`, `deliverables`, payout details); technical architecture (Next.js 14, Supabase RLS, admin separate signed cookie, double-guarded writes via triggers, email via `lib/email.ts`). Stale vs current campaign/deal model.
- `docs/workflow.pdf` (6 pp, 16 Oct 2026): creator onboarding (apply, approve, create password, agreement gate), two paths onto a brief (shortlisted or self-applied), per-creator journey stages (commercials, agreement/MOU sent and received, finalized, script shared, video review, shipping, completed, payment), admin "Send to brand for approval" on every stage, brand-side flow, admin console map, and 11-email notification table. Stale (emails to team replaced by Slack, brand approval loop removed).

## 8. Notes for the next phase
- No doc defines usage rights, revision limits, disputes or creator-initiated cancellation: these are gaps, not decisions.
- The owner's Phase notes in CLAUDE.md are the only place stating the four admin roles and "brand accounts only from admin"; confirm before design.
- Three docs (README, DECISIONS header, DESIGN_GUIDE links) point to files that moved; fix in cleanup phase.
