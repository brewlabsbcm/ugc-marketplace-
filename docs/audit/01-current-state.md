# 01. Current state of BCN (as of 2026-12-08, branch audit/cleanup)

Method: every claim below was read from code or SQL by the audit agents and re-spot-checked by the lead. File paths are relative to the repo root. "Not verified" means it could not be proven from the repository (live database, Vercel and Supabase settings, Meta, Resend and Slack setup). The live Supabase project was NOT accessed: everything about the database is "from repo only".

Detail files behind this document: docs/audit/work/wiring-audit.md, server-audit.md, db-audit.md, db-usage.md, rls-test-results.md, docs-review.md, prototypes-review.md.

## 1. What the build checks say

| Check | Result | Evidence |
|---|---|---|
| Type check (`tsc --noEmit`) | Pass, no errors | docs/audit/work/typecheck.txt |
| Unit tests (vitest) | 25 files, 200 tests, all pass. They cover helpers (validation, campaign rules, crypto, redirects, slots). None cover server actions, RLS or any flow end to end | docs/audit/work/tests.txt |
| Lint | Not configured. `npm run lint` runs `next lint`, which stops to ask for an ESLint setup; there is no .eslintrc or eslint.config. So lint has never run in this repo | docs/audit/work/lint.txt |
| Production build (`next build`) | Pass. Run with dummy Supabase values so it could not reach the live project | docs/audit/work/build.txt |
| Dependency audit | 6 findings, all in the vitest dev chain (vitest 2.1.9, tinypool critical, vite high). Dev only, not in the shipped app | docs/audit/work/npm-audit.json |
| Secrets in git history | None found for Supabase JWT, sb_secret, Resend, Slack, AWS, DB URL, GitHub token patterns (pattern based, not a full entropy scan). Only `.env.example` was ever committed as an env file | lead scan, 2026-12-08 |

## 2. Architecture in one page

- Next.js 15.5 App Router, React 19, TypeScript 5.9, server actions for almost all writes (34 action files, 108 actions in app/actions/), CSS Modules (74 files) plus three global CSS files. 908 tracked files; about 57,000 lines in app, components and lib; 63 SQL migrations.
- Four panels in one Next app: public landing (/ and /brands), creator portal (/creator/*), brand portal (/brand/*), admin portal (/admin/*). One login page (/login) for all roles.
- Auth is split in two. Creators and brands use Supabase Auth (cookie session via @supabase/ssr). Admin does NOT use Supabase Auth: two built-in owner accounts (email in code, scrypt hash in env vars) plus a `staff_accounts` table, a signed 12 hour cookie and an emailed 6 digit code (lib/admin/*).
- Data access: there is no Supabase client in the browser at all. Admin, the brand portal and creator money pages read and write with the service role key (lib/supabase/admin.ts, `server-only`). Creators' own profile reads use their user session and RLS. This means app-side filters, not RLS, are the real boundary for most data.
- Email: Resend (lib/email.ts), sent in the background, best effort, no retry. Team updates: Slack incoming webhook. Rate limiting: Upstash if configured, else database or memory. Instagram: Meta OAuth for verified follower numbers. Crons (vercel.json): daily offers job, weekly Instagram refresh.
- Video: creators paste an external link (Drive, YouTube, Vimeo, Instagram). There is no upload, no storage and no Cloudflare Stream in code. Only agreements and brief reference files use Supabase Storage (two private buckets, signed URLs of 60 seconds).
- Data shape: brand > campaign > brief(s) > deal per creator (offer, counter, accept) > agreement > shipping > script > video(s) > invoice > payment.

## 3. Your decisions checked against the code

| Decision | What the code does | Verdict |
|---|---|---|
| Panels: public, creator, brand, admin | Exactly these four exist | Matches |
| Brand accounts are created only from admin | A public self-signup exists: /brand/signup, linked from /login (app/login/page.tsx:28), action app/actions/brand-auth.ts:45. It creates an inactive brand that waits for BCN. Admin can also create brands (app/actions/brand.ts:35) | Code differs (WR-01) |
| Enquiries from the landing page arrive in admin | Form components/home/ContactForm.tsx saves to `leads` (app/actions/brand-inquiry.ts:29), emails owners, shows in admin Leads and the To-do list. A lead cannot be turned into a brand with one click | Matches, with a gap (WR-06) |
| Admin roles: platform owners, business founders, HR with finance, executors limited to own work | Two roles only: owner and team (lib/admin/roles.ts:8). Nothing limits a team member to their own work; any team member can record payments and return invoices (app/actions/campaign.ts:905, 931) | Code differs (WR-02) |
| Stack: Next.js, TypeScript, CSS Modules, GSAP, Supabase, Zod, react-hook-form, Cloudflare Stream, Resend, Vercel | All present except Cloudflare Stream, which appears nowhere in code, config or docs. Extras in use: Slack, Upstash, lenis, motion, sileo, lucide-react, Meta Instagram API | Differs on Cloudflare Stream |
| No emojis | 0 found in app, components, lib, content, styles | Matches |
| No em dashes | 0 found in those folders | Matches |
| No dashed borders | 0 found | Matches |
| Languages in native script with Noto Sans subsets | 9 Noto subsets loaded (app/layout.tsx:9-17). 14 language labels in native script. Odia has no subset, so falls back to a system font (lib/languages.ts:34). The product UI itself is English only, no translation system | Partial |
| All tokens in a single CSS file | Tokens live in 5 places: styles/tokens.css, styles/typography.css, app/globals.css:167, components/home/HomePage.module.css:9-23 (a second palette, `--lp-*`), components/admin/admin.module.css:1580, components/shared/DashboardShell.module.css:8. 48 hex values in CSS and 458 px lines outside the token file | Code differs (WR-13) |
| (Owner preference) no lucide icons | lucide-react imported in 45 files | Code differs (WR-12) |
| (Owner preference) product name BCN | "blackcoffee network" appears 87 times in 75 files, including every page title | Code differs (WR-16) |

## 4. Roles and permissions as built

| Actor | How they sign in | What the code lets them do |
|---|---|---|
| Public visitor | none | See landing; send brand enquiry (rate limited, honeypot, no CAPTCHA); apply as creator; self-sign-up as brand (inactive until BCN switches on) |
| Creator (approved) | Supabase Auth, password | Find work and apply, accept, counter or decline offers, sign agreements, add shipping address, submit video links, send invoice, edit profile and payout details, close own account. Must have set a password and accepted the platform agreement (lib/auth/current.ts:70-77) |
| Creator (applied, in review, rejected) | cannot get in until approved | /creator/waiting |
| Brand (active) | Supabase Auth, password | See own campaigns and briefs, request campaigns and briefs, answer creator-profile approvals, comment on videos, message BCN. Never sees fees or budgets (by query design) |
| Admin owner | env hash or staff account, plus emailed code | Everything, including team, system health, PAN and bank details, dropping a creator, settlements |
| Admin team | staff account, plus emailed code | Everything except team, system health, PAN and bank, dropping a creator. Also sees Leads including budgets (SV-07) |

## 5. Rules currently in force in code (not in docs)

Enforced in the database (migrations): a campaign state machine (supabase/migrations/0060, guard_campaign_completion): completion needs an agreed deal and zero blockers, cancel only before anyone agreed. A deal state machine (0062 guard_deal). Slots and drops (0063). An invoice is unique per campaign and creator while live, payment must equal invoice total, paid invoices cannot be edited (0062). A video can only be resubmitted after "changes requested" (0050). Creator profile updates are limited to five columns (0052). Creator sample links capped at 3.
Enforced only in app code: the order of agreement, shipping and video steps, who may do what in admin, brand visibility of money, account status checks (brand inactive, creator rejected), email-once rules, offer 48 hour window and expiry.
Rules that exist only in comments or docs and are NOT in code: admin sign-in alert (SV-05), usage rights, revision limits, dispute handling, TDS deduction (promised in lib/agreement.ts:143, no field in schema), "payment within 15 days" (promise in copy, not enforced or tracked).

## 6. Route inventory

### 1.1 Layouts (all of them)

| Layout | Applies to | What it does |
|---|---|---|
| app/layout.tsx:76 | everything | `<html lang="en">`, loads 5 Latin fonts + 9 Noto Sans script subsets (lines 9-17, 52-60), mounts `AppToaster` (sileo). Title "blackcoffee network" (line 66) |
| app/admin/(portal)/layout.tsx:14 | all /admin/* except `set-password`, `action-required` | `requireAdmin()` (line 15), DashboardShell with nav, AdminSearch, role label. Owner-only nav items for Team and System health (lines 76, 78) |
| app/brand/(portal)/layout.tsx:10 | brand portal | `requireBrand()` (line 11), nav Campaigns / Videos / Approvals (with pending badge) / Settings |
| app/creator/(portal)/layout.tsx:53 | creator portal | `requireCreator()` (line 54), nav Home / Find work / Offers (badge) / My work / Earnings / Profile |

No layout exists for: /login, /forgot-password, /reset-password, /become-a-creator/apply, /brand/signup, /brand/create-password, /creator/create-password, /creator/agreement, /creator/waiting, /admin/set-password, /privacy, /terms, /instagram-data-deletion. These render their own shell (AuthPageShell, LegalFrame, PendingStage, PublicFrame) from the page file.

### 1.2 Edge gate: middleware.ts
- Matcher excludes static assets (middleware.ts:161). Runs for everything else.
- Old logins `/creator/login`, `/brand/login`, `/admin/login` redirect to /login (lines 39, 73-76). Moved: `/creator/forgot-password`, `/creator/reset-password` (line 41).
- Signed-out-only pages: /login, /brand/signup, /forgot-password, /become-a-creator/apply (lines 31-36). A signed-in person is bounced to their home.
- Admin pages: valid admin cookie or redirect to /login (line 90). Brand/creator pages: Supabase `getClaims`, role from signed hint cookie or lookup in `brands`/`creators` (line 116 onward). Wrong portal redirects to own home (line 155).
- Comment at middleware.ts:14 states this is convenience, not the boundary; every page re-checks.

### 1.3 Pages

Legend for states: L = loading.tsx in route group (components/shared/PageSkeleton), E = error.tsx (PortalError), N = not-found.tsx (ErrorState). Public pages have no loading file; root `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx` apply. There is no `Suspense` anywhere in the repo (grep: 0 hits), so no streaming; each page awaits all its data.

**Public**

| Route | File | Auth | Renders | Data | States |
|---|---|---|---|---|---|
| / | app/page.tsx:22 | none, static (`force-static` line 8) | Landing, Creator view (HomePage + 3D hero) | `loadReels()` reads /public/media/reels | root error only; no empty state needed |
| /brands | app/brands/page.tsx | none, static | Same landing, Brand view, contains enquiry form (ContactForm) | same | same |
| /for-brands | app/for-brands/page.tsx:7 | none | redirect to /brands#contact | none | n/a |
| /become-a-creator | app/become-a-creator/page.tsx:5 | none | redirect to /apply | none | n/a |
| /become-a-creator/apply | app/become-a-creator/apply/page.tsx | signed-out-only (middleware:35) | RegisterWizard (615 lines) | options (categories, styles, lists), Instagram claim | root error only |
| /login | app/login/page.tsx | signed-out-only | UnifiedLoginForm (all three roles, staff gets emailed code) | none | reason banners lines 14-16 |
| /forgot-password | app/forgot-password/page.tsx | signed-out-only | ForgotPasswordForm | none | - |
| /reset-password | app/reset-password/page.tsx:25 | session from emailed link | creator or brand PasswordForm | current user | redirect to sign-out when no account |
| /privacy, /terms | app/privacy/page.tsx (418 lines), app/terms/page.tsx (428 lines) | none | Legal text inside LegalFrame | static JSX | - |
| /instagram-data-deletion | app/instagram-data-deletion/page.tsx | none | Meta-required deletion instructions | static | - |
| /auth/callback | app/auth/callback/route.ts:23 | one-time token | verifies OTP / code, redirects to `next` | Supabase | bad link goes to /login?reason=link_expired |
| /auth/signout | app/auth/signout/route.ts | any | ends session | - | - |

**Brand portal** (all `requireBrand`, lib/auth/current.ts:88; brand must be `active`, else redirect to sign-out)

| Route | File:guard line | Renders | Data | States |
|---|---|---|---|---|
| /brand/signup | app/brand/signup/page.tsx (no guard; signed-out-only) | SignupForm: public self-serve brand account (creates INACTIVE brand) | brandSignUp action | see WR-01 |
| /brand/create-password | app/brand/create-password/page.tsx:14 | PasswordForm after emailed link | `getCurrentBrand` | redirects if inactive / already set |
| /brand/dashboard, /brand/home | dashboard/page.tsx:7, home/page.tsx:7 | redirect to /brand/campaigns | - | n/a |
| /brand/campaigns | campaigns/page.tsx:15 | list of campaigns + "request a campaign" | lib/data/brandCampaigns | L E N; empty copy present |
| /brand/campaigns/[id] | campaigns/[id]/page.tsx:28 | briefs, progress, approved videos tab, Add a brief | getBrandCampaign, getFinalVideos | L E N; "No briefs yet." (line 81) |
| /brand/briefs/new | briefs/new/page.tsx:11 | CreateBriefPanel (new request, optional ?campaign=) | getBrandCampaign | L E N |
| /brand/briefs/[id] | briefs/[id]/page.tsx:39 | BrandBriefView: status, creators, videos with comments, thread, send-back note | getBrandDashboard, approvals, videos, messages, references | L E N |
| /brand/briefs/[id]/edit | briefs/[id]/edit/page.tsx:16 | edit draft/pending brief; else redirect | getBrandDashboard | L E N |
| /brand/approvals | approvals/page.tsx:11 | creator-profile approvals from BCN | getBrandApprovals, getBrandCreatorProfiles | L E N; empty copy in BrandApprovals |
| /brand/videos | videos/page.tsx:10 | approved final videos grouped | getFinalVideos | L E N; empty copy |
| /brand/settings | settings/page.tsx:8 | change password only (SettingsPanel, 57 lines) | none | - |

**Creator portal** (all `requireCreator`: password set, platform agreement accepted, status approved; lib/auth/current.ts:70-77)

| Route | File:guard line | Renders | Data | States |
|---|---|---|---|---|
| /creator/create-password | page.tsx:15 | first password after approval email | getCurrentCreator | redirects handled |
| /creator/agreement | page.tsx:11 | platform-level agreement click-through (AgreementGate) | hasAcceptedCurrentAgreement | - |
| /creator/waiting | page.tsx:10 | "application in review" (PendingStage + MemeSlot) | creator row | - |
| /creator/dashboard | dashboard/page.tsx:23 | waiting offers, GetReady checklist, overview | briefs, opportunities, payout, address, instagram, offers | L E N |
| /creator/opportunities | opportunities/page.tsx:11 | Find work list (open briefs) + tabs | getOpportunities | L E N; empty text in OpportunitiesList |
| /creator/opportunities/[id] | [id]/page.tsx:12 | brief detail, apply at budget or suggested fee; redirects to Offers if a deal exists | getOpportunityDetail | L E N |
| /creator/offers | offers/page.tsx:13 | OfferCard list: accept / suggest fee / decline | getMyOffers | L E N |
| /creator/briefs | briefs/page.tsx:18 | "My work" list of campaigns | getMyBriefs, getMyCampaignMoney | L E N |
| /creator/briefs/[id] | [id]/page.tsx:19 | one brief: agreement, script, shipping, video upload slots, messages | getMyBriefs, address, messages | L E N |
| /creator/campaigns/[id] | campaigns/[id]/page.tsx:23 | campaign overview (all briefs, fee total, invoice state) | getMyCampaignMoney | L E N. Overlaps /creator/briefs/[id] (see WR-18) |
| /creator/videos | videos/page.tsx:11 | "Approved work" | getFinalVideos | L E N; empty copy |
| /creator/earnings | earnings/page.tsx:35 | earnings summary | getMyBriefs | L E N |
| /creator/invoices | invoices/page.tsx:38 | per-campaign invoice readiness checks, SendInvoice, returned/paid state | getMyCampaignMoney | L E N |
| /creator/profile | profile/page.tsx:32 | tabs: profile, bank/tax, address, Instagram verify | creator, payout, address, instagram | L E N |
| /creator/settings | settings/page.tsx:8 | password, close account | none | - |

**Admin portal** (all `requireAdmin`; roles only `owner`/`team`, lib/admin/roles.ts:8)

| Route | File:guard line | Renders | Data | Notes |
|---|---|---|---|---|
| /admin/set-password | page.tsx (no guard; middleware OPEN_PORTAL_PAGES:50) | staff set password from invite | cookie token | outside portal group: no L/E/N |
| /admin/dashboard | dashboard/page.tsx:41 | Home: counts from inbox, campaigns, payments | inbox, campaigns, payments | L E N |
| /admin/inbox | inbox/page.tsx:9 | "To do": 21 item kinds (lib/inbox.ts:9-30), all produced by lib/data/inbox.ts | getInboxItems | L E N |
| /admin/campaigns | campaigns/page.tsx:39 | tabs Live / Requested / Completed / All, paged | listCampaigns | L E N |
| /admin/campaigns/new, [id]/edit | new:12, edit:13 | CampaignForm | brands, staff | - |
| /admin/campaigns/[id] | [id]/page.tsx:37 | campaign hub: briefs, offers, negotiation, invoices, payments, videos tab, pause/complete/cancel/reopen/drop | getCampaign | 386 lines |
| /admin/campaigns/[id]/briefs/[briefId]/creators | page.tsx:16 | AddCreators step (roster, paste list, offers, send to brand, open to apply). Redirects if brief not approved or campaign not live (lines 24-25) | getCampaign, getRosterLite | - |
| /admin/briefs, /admin/briefs/requests, /admin/briefs/new | 17, 13, 16 | legacy brief lists + new brief. NOT in the nav (layout.tsx:25-35), reachable from back links only | getAllBriefs | see WR-18 |
| /admin/brands, /admin/brands/new, /admin/brands/[id] | 15, 9, 17 | brand list, create brand, brand overview | getBrands, getBrandOverview | - |
| /admin/brands/[id]/briefs/[briefId] | page.tsx:38 | brief page: edit/accept/send back/decline, creators sheet (CampaignSheet 523 lines), thread, timeline | getBrief, messages, timeline, references | 212 lines |
| /admin/creators, /admin/creators/[id], /admin/creators/[id]/edit | 12, 27, 14 | applications queue + All creators; profile; edit | getCreatorQueue, getCreatorHistory | - |
| /admin/leads | leads/page.tsx:13 | landing-page enquiries, status only (see WR-06) | getLeads | - |
| /admin/payments | payments/page.tsx:47 | To pay / Sent back / Paid / Reports, record payment, return invoice, CSV | getPayments | - |
| /admin/payments/export | route.ts:11 | CSV (no PAN/bank) | getPayments | session only, any role |
| /admin/videos | videos/page.tsx:14 | all approved work by brand | getFinalVideos | - |
| /admin/settings, /lists, /team, /health | 11, 17, 13, 47 | account; option lists; team (owner only, redirect otherwise line 14); health (owner only, 404 line 48) | options, staff, health | health is `force-dynamic` (line 18) |
| /admin/finance, /admin/action-required | redirect-only | redirect to /admin/payments and /admin/inbox | - | legacy, no inbound links |

### 1.4 Route handlers

| Route | Auth | What it does |
|---|---|---|
| /api/agreements/[briefId]/[creatorId]/[kind] | admin session, or the creator themself (`me` or own id) | redirects to 1-minute signed URL or external link; kinds agreement, signed, invoice (`invoice` reads legacy `brief_creator_tracking.invoice_link`, route.ts:40-44) |
| /api/brief-references/[fileId] | admin or the owning brand | signed URL redirect |
| /api/cron/offers | `Bearer CRON_SECRET` else 404 (route.ts:9-12) | closes stale offers, sends reminders. Scheduled daily 00:30 UTC (vercel.json) |
| /api/cron/instagram | cron secret (not read in detail) | weekly refresh (vercel.json) |
| /api/instagram/connect, /callback | creator or apply visitor | OAuth start/finish (callback lines 20-86) |
| /api/instagram/data-deletion, /deauthorize | Meta signed requests | forget account |
| /api/webhooks/resend | webhook | bounce/complaint to system health (lib/health/resendWebhook.ts) |

Not verified: that CRON_SECRET, INSTAGRAM_APP_ID/SECRET, RESEND_API_KEY, Slack webhook and the Resend webhook secret are set in Vercel. Code degrades quietly without them (lib/email.ts:67-70; lib/instagram.ts:22-24).

## 7. Features and their labels

Labels: WE = Working end to end, P = Partial, UI = UI only (not wired), B = Broken, M = Missing. "Working end to end" here means every hop exists in code. Whether it works on the live site needs a real click-through (not done in this audit).

No feature was found Broken or UI-only. Two things are Missing (usage rights, lead to brand conversion in one click); several are Partial.

### Public
| Feature | Label | Evidence |
|---|---|---|
| Landing page (creator + brand views, 3D hero, reels) | WE | app/page.tsx, app/brands/page.tsx, components/home/*. Marketing numbers are hardcoded (WR-17) |
| Brand enquiry form | WE | ContactForm.tsx:53 -> submitBrandInquiry (brand-inquiry.ts:29): honeypot, rate limit 5/10 min, saves `leads`, emails owners, confirmation email to brand. Not verified: owner emails list populated |
| Lead follow-up in admin | P | LeadsList.tsx (status new/contacted/closed only). No "create brand from lead" (WR-06) |
| Creator apply | WE | RegisterWizard.tsx:178 -> submitApplication (application.ts:41): creates auth user, creator, categories, socials, Instagram claim, sample links, rollback on failure, email + Slack |
| Instagram verify at apply | P | wired (callback route) but needs INSTAGRAM_* env and Meta approval: Not verified |
| Legal pages | WE | static text; privacy/terms 400+ lines each |
| Forgot/reset password | WE | ForgotPasswordForm -> sendPasswordResetLink (auth.ts:46); /auth/callback; reset page |

### Creator
| Feature | Label | Evidence |
|---|---|---|
| Approval -> create password | WE | reviewCreator (review.ts:44) sends link (passwordLink) -> /auth/callback -> /creator/create-password. Rejection/in-review send nothing (review.ts doc, by decision) |
| Platform agreement (click-through) | WE | AgreementGate.tsx:47 -> acceptAgreement; enforced by requireCreator (current.ts:76) |
| Dashboard | WE | dashboard/page.tsx |
| Find work / opportunities + apply | WE | applyToOpportunity (opportunity.ts:24) with live-campaign, deadline, existing-deal and fixed-budget checks |
| Offers: accept / suggest fee / decline | WE | OfferCard.tsx:70,128,103 -> offer.ts:46,100,78 (accept via RPC `accept_deal`) |
| Per-brief agreement: download, sign, upload or link | WE | AgreementView.tsx:78,57 -> creator-journey.ts:39,88; BCN accepts in CreatorJourney.tsx:557. Signed copy is a file or an external link |
| Script view | WE | ScriptView; scripts are a link BCN shares (brief.ts:563) |
| Shipping address | WE | AddressForm -> upsertShippingAddress |
| Video / static delivery | P | DeliverableSection.tsx:61 -> submitDeliverable (deliverable.ts:36): creator PASTES a link (Drive, YouTube unlisted). No file upload, no storage, no Cloudflare Stream anywhere in code (WR-04) |
| Revisions (resubmit after "changes requested") | WE | deliverable.ts:79-81 + DB guard `guard_deliverable_transition` allows update only when rejected (supabase/migrations/0050_video_slots.sql:61-63) |
| Campaign messages with BCN | WE | CampaignMessages -> sendCreatorMessage; replies emailed (creator-messages.ts:56-90) |
| Earnings | WE | earnings/page.tsx (read-only view from getMyBriefs) |
| Invoices (auto-built, number, send) | WE | SendInvoice.tsx:35 -> sendInvoice (offer.ts:164); DB enforces ready state (lines 216-217); Slack to team |
| Payout / PAN / bank / billing details | WE | PayoutDetailsForm, InvoiceDetailsForm -> upsertPayoutDetails, saveInvoiceDetails (encrypted, lib/payoutCrypto.ts) |
| Profile edit | WE | ProfileEditor.tsx:53 -> saveProfile |
| Settings: password, close account | P | SettingsPanel.tsx:80 -> deactivateAccount (creator-settings.ts:63): no guard for agreed work / open offers / unpaid invoice, no team notification (WR-03) |
| Instagram connect on profile | P | needs env: Not verified |
| Reminders (offer closing, agreement, work due) | WE (code) | lib/data/reminders.ts via cron; needs CRON_SECRET and Vercel cron: Not verified |

### Brand
| Feature | Label | Evidence |
|---|---|---|
| Signup (self-serve) | WE but contradicts decision | SignupForm.tsx:29 -> brandSignUp (brand-auth.ts:45), creates inactive brand; linked from /login (login/page.tsx:28) (WR-01) |
| Account created by admin + set-password email | WE | BrandForm.tsx:55 -> createBrand (brand.ts:35); sendBrandSetupLink; /brand/create-password -> setBrandPassword (brand-auth.ts:125) |
| Home | WE | redirects to Campaigns (home/page.tsx:8) |
| Campaigns list / detail | WE | brand/campaigns pages, no fees shown |
| New brief request / draft / send / edit / delete draft | WE | CreateBriefForm.tsx:183-186,238 -> brand-portal.ts:120,176,220; reference uploads :249 |
| Send-back by BCN, reply on thread | WE | returnBriefToBrand (brief.ts:181) -> brand sees note; BrandBriefThread -> sendBriefMessageAsBrand (brand-portal.ts:290) |
| Creator profile approvals | WE | BrandApprovals.tsx:28 -> respondToApproval (approvals.ts:78), Slack to team. Brand "no" holds offers (campaign.ts:397-399) |
| Videos + comments | WE | BrandVideos.tsx:30 -> addBrandVideoComment (video-comments.ts:31): Slack + timeline; BCN passes it to the creator manually |
| Brand approves final video | M (by decision) | BCN approval is final: brief.ts:461-466; brand cannot approve |
| Settings | P | password change only (brand/SettingsPanel.tsx:57). No company details, contact edit, notification settings |
| Deactivate | M (by decision) | none |

### Admin
| Feature | Label | Evidence |
|---|---|---|
| Login with emailed code | WE | unifiedSignIn (unified-auth.ts:37) -> signInAdmin (lib/admin/signIn.ts) |
| Set password from invite | WE | SetPasswordForm.tsx:34 -> setStaffPassword |
| Home dashboard | WE | dashboard/page.tsx |
| To-do inbox (21 kinds) | WE | lib/inbox.ts, lib/data/inbox.ts |
| Creators: applications, review, edit, invite, preview | WE | CreatorQueue.tsx:56,72 -> reviewCreator; CreatorEditForm.tsx:147; InviteCreatorButton.tsx:34 |
| Brands: list, create, edit, activate, send access link | WE | BrandForm.tsx:55,59,66,71 |
| Leads | P | see above |
| Enquiry -> brand account | P | manual: staff re-key the brand (WR-06) |
| Campaigns: create/edit/make live/pause/resume/complete/reopen/cancel | WE | CampaignActions.tsx:24,62,79,98,101,110,124; campaign.ts:98-323 |
| Briefs: create, accept brand request, send back, decline, edit, delete, owner, notes, thread | WE | BriefForm.tsx:193,210,227,238; AdminNewBrief; BriefOwnerSelect.tsx:30; BriefTimeline.tsx:44; BriefThread.tsx:39 |
| Casting: add creators, offers, send to brand, open to apply, close | WE | AddCreators.tsx:187 -> fillBrief (campaign.ts:753) |
| Applicants: accept at their price, decline | WE | OfferOne.tsx:111 -> acceptApplication; BriefOffers.tsx:169 -> declineApplication |
| Deals / negotiation | WE | BriefPanels.tsx:146 -> answerCounter (campaign.ts:638: accept / counter / keep as final / withdraw); setAgreedFee :78 |
| Agreements: send link, upload PDF, check signed copy, ask for new copy, mark received | WE | CreatorJourney.tsx:436,347,557,529,587; SheetBulkBar bulk |
| Shipping: shipped / delivered, tracking, product details, returned flag | P | updateShipping/markProductReturned. Returned is a timestamp only (WR-24) |
| Scripts: share link to one or many | WE | ScriptShare.tsx:37; SheetBulkBar.tsx:61 |
| Video review: approve / ask for changes, brand comments thread | WE | DeliverableReview.tsx:73,85 -> adminReviewDeliverable (brief.ts:470) |
| Mark creator complete / undo | WE | CreatorJourney.tsx:828,856; guarded by approved videos (journey.ts:317-320) |
| Payments: record payment (UTR), return invoice, export | WE | CampaignActions.tsx:164 -> recordPayment / returnInvoice; payments/export |
| Drop creator + settlement | WE | DropCreator.tsx:23,78 -> drop_creator RPC, recordSettlement (owner only) |
| Team and roles | P | TeamList.tsx: only owner/team (WR-02) |
| Settings: lists | WE | ListsEditor.tsx |
| System health, journeys, integrity, resend events | WE | settings/health; HealthEvents.tsx:74; HealthActions.tsx:24 |
| Global search | WE | AdminSearch.tsx:54 -> adminSearch (search.ts:24) |
| Usage rights / licence terms per campaign | M | no field in brief or campaign schema (lib/schemas/brief.ts, campaign.ts); only static legal text (WR-05) |

## 8. Statuses: who sets them, who reads them

Source types: lib/database.types.ts:13-50 (hand-written, not generated).

| Status | Values | Set by (code) | Read by | Flags |
|---|---|---|---|---|
| creators.status | applied, in_review, approved, rejected | applied: application.ts:109. Others: reviewCreator (review.ts:55); deactivateAccount sets `rejected` (creator-settings.ts:65) | requireCreator, queues, offers | No transition guard: approved can go to rejected or in_review with live deals; `applied` can't be set back (review.ts:25). `rejected` doubles as "left" via `left_at` |
| brands.status | active, inactive | brandSignUp inactive (brand-auth.ts:104); createBrand active (brand.ts:60); updateBrand (brand.ts:117) | requireBrand, getActiveBrand, login | Inactive brand with live campaigns not guarded |
| briefs.review_status | draft, pending, approved, declined | brand-portal.ts:150,195; brief.ts:191,233,314; campaign.ts:306 | brand/admin views, sendOffers guards (campaign.ts:349) | OK; DB trigger guard 0043 |
| briefs.origin | admin, brand | insert | views | - |
| briefs.open_for_applications | bool | open/close, campaign close | Find work | - |
| brief_applications.status | pending, shortlisted, declined | apply (pending), sendOffers (shortlisted :445), decline (:518) | admin applicants, creator Find work | An applicant accepted via acceptApplication: set by RPC (Not verified) |
| brief_approvals.status | pending, approved, changes_requested | askBrandToApprove, sendBriefApprovalRequest (insert pending); respondToApproval; adminReviewDeliverable auto-approves legacy (brief.ts:520-526) | brand approvals, sendOffers hold | Stage labels other than "Creator" are legacy and gate nothing (WR-18) |
| campaigns.status | draft, requested, live, paused, completed, cancelled | requested: DB trigger (0057:271), live: createCampaign :108 / makeCampaignLive / briefs_follow_review, paused/resumed/completed/reopened/cancelled in campaign.ts | everywhere | `draft` is never set by app code (only compared: brief.ts:242, campaigns/[id]/page.tsx:101) |
| brief_creators.decision | pending, accepted, rejected | accepted by RPC accept_deal | many readers (shortlist, MOU) | `rejected` is never set by app code (read in admin pages; only migration 0057:342 touches it) |
| brief_creator_tracking.offer_state | offered, countered, accepted, declined, withdrawn, expired | sendOffers :412, suggestFee :125, acceptOffer (RPC), declineOffer :86, withdraw :315,676, expire campaigns.ts:528 | creator/admin | Effective state computed with expiry (campaigns.ts:129). Pause pauses expiry (campaigns.ts:519-524) |
| deal_offers.outcome | accepted, declined, countered, withdrawn, expired, superseded | actions above | negotiation history | - |
| deliverables.status | pending_admin, pending_brand, approved, rejected | creator insert (default pending_admin); adminReviewDeliverable :492 | all video views | `pending_brand` and `rejected_by = 'brand'` are never set by current code, still read in about 12 places (journeyStage.ts:100, tracker.ts:198-209, DeliverableReview.tsx:17, DeliverableSection.tsx:19, health/journeys.ts:181, health/integrity.ts:134) |
| deliverables.type | script, video | shareScript, submitDeliverable | - | - |
| shipping_status | not_shipped, shipped, delivered | updateShipping | creator and admin | No order check; `not_shipped` re-selectable after delivered |
| invoices.status | sent, returned, approved, paid, void | sent: sendInvoice; returned: returnInvoice :914; paid: DB on payment | payments, creator invoices | `approved` and `void` are never set by app code (read as filters, e.g. campaigns.ts:285, inbox.ts:311). Could only be set by DB/manual SQL: Not verified |
| payments (method/status) | bank_transfer/payout; initiated/paid/failed | method bank_transfer only (campaign.ts:944) | - | `payout` method and PaymentStatus type unused |
| leads.status | new, contacted, closed | setLeadStatus | admin | - |

Transitions that can happen in invalid order (code-verified):
1. Agreement sent for a creator whose deal is not accepted (journey.ts:96-108 matches only on brief + creator, no `decision` or `offer_state` check). Contrast `receiveMou`, which does check `decision = accepted` (:247).
2. Shipping set shipped/delivered before the agreement is signed or the deal is agreed; and with no row matched it still returns "Shipping updated." (journey.ts:278-306).
3. `reviewCreator` reject on an approved creator with agreed work (no check, review.ts:55-61); `deactivateAccount` likewise.
4. `updateBrand` to inactive on a brand with live campaigns (brand.ts:117-160).
5. `reopenCampaign` from completed to live without any check that payments are still consistent (campaign.ts:273-283). (DB may enforce: Not verified.)
6. `submitDeliverable` on `existing` updates content only if the DB guard allows (rejected only), so this one is guarded in the DB (migration 0050:61-63), not in code.

## 9. Database summary (from repo only)

41 tables, 1 view, 2 storage buckets, about 55 functions, about 35 triggers. RLS is enabled on every table. Full structure, RLS matrix and findings are in 04-database.md. The live database was not read; which migrations are applied is unknown (REBUILD_STATUS.md says 0063 was not yet run on 30 Nov).

## 10. What was not verified

Live database state and settings; whether Vercel has RESEND_API_KEY, CRON_SECRET, SLACK_UPDATES_WEBHOOK_URL, PAYOUT_ENCRYPTION_KEY, INSTAGRAM_* and Upstash set; Meta app approval; any rendering in a browser; responsive behaviour and accessibility.
