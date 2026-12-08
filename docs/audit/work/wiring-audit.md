# Wiring audit: routes, pages, components, actions

Scope: app/**, components/**, lib/routes.ts, lib/data/*, lib/emails/*, app/actions/*, content/*, styles/*, middleware.ts.
Method: read code, grep, importer analysis (script over git ls-files). Docs were treated as evidence only. Nothing was run against the live database or production; nothing in the repo was modified. "Not verified" = could not be proven from code (env vars, live DB state, Meta/Resend/Slack setup).
Date of audit: 2026-12-08. Branch: audit/cleanup.

Conventions: `file:line`. "Admin" = staff cookie session (`requireAdmin`, lib/admin/guard.ts:34). Counts come from grep/ripgrep over tracked files in app, components, lib, content, styles.

---------------------------------------------------------------------------
## 1. ROUTE INVENTORY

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

---------------------------------------------------------------------------
## 2. COMPONENT INVENTORY (line counts; **bold** = over 400)

Totals (tsx/ts / css): components/admin 52 files 8,215 lines / 6 css 3,696; brand 12 / 1,617 / 3 css 1,258; creator 23 / 3,002 / 8 css 2,265; home 33 / 3,355 / 19 css 1,937; shared 41 / 2,950 / 36 css 3,539; motion 2 / 141 / 1 css 21. app/actions 34 files 5,342 lines. 74 CSS Modules + 3 global css files.

**components/admin (campaign ops, creators, brands, team, health)**: **CreatorJourney 1127**, **CampaignSheet 523**, **BriefForm 519**, AllCreators 316, CreatorEditForm 305, CreatorQueue 195, DeliverableReview 199, BrandForm 179, LeadsList 179, TeamList 201, ListsEditor 181, CreatorDetailsFields 190, CreatorPreview 190, BriefsList 192, CreatorPanel 182, SheetBulkBar 145, AdminSearch 138, BrandList 134, BriefRequests 143, BriefTimeline 129, BriefThread 102, HealthEvents 103, InboxList 105, CreatorThreads 95, ScriptShare 83, BrandOverviewCard 91, JourneyBoard 67 (health journeys, not the campaign journey), SocialHandleList 54, BriefTabs 53, SetPasswordForm 59, BriefOwnerSelect 58, InviteCreatorButton 46, AdminNewBrief 32, HealthActions 31, AdminShell 28, BriefList 25, BriefStatusPill 24, CampaignPhasePill 22, WhoBar 22, CreatorsTabs 18, SettingsTabs 13, SectionTabs 9, CreatorPreviewButton 19.
 components/admin/campaigns: AddCreators 380, BriefPanels 280, BriefOffers 243, CampaignActions 229, OfferOne 180, DropCreator 122, CampaignForm 118, BriefSlots 93, SlotBar 44.
 CSS: **admin.module.css 2154**, **campaigns.module.css 824**, Home 322, ListsEditor 150, AdminDashboard 146, JourneyBoard 100.

**components/brand**: **CreateBriefForm 543**, BrandBriefParts 247, BrandApprovals 195, BrandBriefView 180, BrandVideos 105, SignupForm 96, BrandBriefThread 67, PasswordForm 62, SettingsPanel 57, BrandShell 28, CampaignParts 21, CreateBriefPanel 16. CSS: **brand.module.css 955**, BrandCampaigns 156, BrandBriefView 147.

**components/creator**: **RegisterWizard 615**, AgreementView 227, MyBriefs 229, OpportunitiesList 181, OfferCard 162, OpportunityDetail 157, SocialProfilesField 165, DeliverableSection 156, ProfileEditor 149, SettingsPanel 128, AgreementGate 126, DashboardOverview 114, InvoiceDetailsForm 82, AddressForm 74, PasswordForm 66, PayoutDetailsForm 68, SampleLinksField 64, GetReady 49, SendInvoice 47, ForgotPasswordForm 46, CampaignMessages 39, ScriptView 30, CreatorShell 28. CSS: **creator.module.css 941**, RegisterWizard 341, OpportunitiesList 228, Offers 214, OpportunityDetail 190, SocialProfilesField 174, Earnings 133.

**components/home (landing)**: **HeroRing 606**, ReelPlayer 387, LandingBrands 262, HeroScene 209, ContactForm 193, LandingReelWall 172, HomePage 165, LandingHeader 107, LandingNeverAgain 90, LandingContact 77, LandingHero 76, landingView 68, LandingFooter 68, HeroLoader 80, LandingSteps 62, HeroCard 55, LandingReel 53, ThemeToggle 50, LandingProcess 44, StackCards 42, LandingServices 41, LandingFAQ 40, loadReels 64, assignReels 58, useScrambleText 46, reels 31, DigitColumn 31, Wordmark 16, LandingRoot 32, LandingCreators 26, theme 29, constants 5. CSS 19 files, 1,937 lines (HomePage.module.css holds the landing palette).

**components/shared (used by all panels)**: **DashboardShell 333 (+ css 491)**, MultiSelect 313, AuthPageShell 130 (+ css 284), InvoiceDocument 132, DataTable 101, UnifiedLoginForm 97, MessageThread 91, OptionTile 90, StepTracker 29, ConfirmDialog 83, PendingStage 81, InstagramStats 79, PhoneField 76, InstagramVerify 75, DocPreview 74, FormField 73, LegalFrame 71 (+ LegalPage.css 248), FinalVideos 68, Button 68, SidePanel 63, PortalError 58, AppToaster 57, ErrorState 49, SelectField 60, StatusPill 53, SaveBar 47, Pager 47, FollowersRange 40, NextStepCard 39, PageHeader 38, MemeSlot 38, Tabs 36, InstagramDisconnect 36, BrandAvatar 32, ChecklistRow 30, PageSkeleton 28, HowItWorks 23, FilePreview 19, PublicFrame 25, SummaryStrip 17, useConfirm 51.
**components/motion**: LetterField 65, SmoothScroll 76.

Over 400 lines elsewhere (for maintainability): app/actions/campaign.ts 970, lib/data/brief.ts 700, app/actions/brief.ts 623, lib/data/campaigns.ts 550, app/terms/page.tsx 428, app/privacy/page.tsx 418, lib/database.types.ts 1424 (hand-maintained despite a `types:db` script, package.json).

Importer analysis (script over every import of every file under components/lib/content): zero unreferenced component files. `ContactForm.tsx` has no static import but is loaded via `dynamic(() => import('./ContactForm'))` at LandingContact.tsx:23. No unused lib files. Unused EXPORTS are listed in section 6.

---------------------------------------------------------------------------
## 3. FEATURE LIST (label by tracing code)

Labels: WE = Working end to end, P = Partial, UI = UI only (not wired), B = Broken, M = Missing. "Live behaviour" cannot be proven from code alone; WE means every hop exists in code.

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

---------------------------------------------------------------------------
## 4. WIRING TABLE (lifecycle)

"Next" = what should follow. Result: Wired / Partial / Not wired / Missing.

### 4.1 Brand enquiry to brand account
| UI (file:line) | Action | Writes | Should happen next | Result |
|---|---|---|---|---|
| ContactForm.tsx:53 "Start a campaign" | submitBrandInquiry (brand-inquiry.ts:29) | `leads` row; emails owners; confirmation to brand | Admin sees lead in To-do, follows up | Wired. Lead appears in inbox kind `lead` (lib/inbox.ts:12) |
| LeadsList.tsx:151-168 Mark contacted / Close | setLeadStatus (leads.ts:16) | leads.status | Turn the lead into a brand | Not wired: no "Create brand" from lead; staff re-key in BrandForm (WR-06) |
| BrandForm.tsx:55 Create brand + invite | createBrand (brand.ts:35) | auth user, `brands` (active), setup link email | Brand sets password, logs in | Wired (brandWelcome email via lib/brandSetup.ts) |
| /brand/signup SignupForm.tsx:29 | brandSignUp (brand-auth.ts:45) | auth user, `brands` status inactive; Slack to team | Admin switches on, sets link | Wired, but outside the decided path (WR-01) |
| BrandForm.tsx:59 status Active | updateBrand (brand.ts:117) | brands.status; sets login block | For a signup brand: emails password link | Wired |
| PasswordForm brand :26 | setBrandPassword (brand-auth.ts:125) | auth password, brands.password_set_at | land in portal | Wired. requireBrand does not enforce a set password (WR-21) |

### 4.2 Brief / campaign request, review
| UI | Action | Writes | Next | Result |
|---|---|---|---|---|
| CreateBriefForm.tsx:186 Send | submitBriefAsBrand (brand-portal.ts:120) | `briefs` (origin brand, pending); DB trigger makes a `requested` campaign (supabase/migrations/0057:271) | Brand emailed "received", Slack to team, admin To-do `request` | Wired |
| CreateBriefForm.tsx:185 Save draft | same / saveBrandBrief :176 | review_status draft | invisible to BCN | Wired |
| BriefForm.tsx:193 Accept | updateBrief intent accept (brief.ts:271) | review_status approved, shared_at; trigger `briefs_follow_review` makes campaign live (0057:432) | Brand emailed approved; admin proceeds to casting | Wired |
| BriefForm.tsx:210 Send back | returnBriefToBrand (brief.ts:181) | review_status draft + note, thread message | brand emailed, sees note on draft; resend returns to Requests | Wired |
| BriefForm.tsx:227 Decline | declineBriefRequest (brief.ts:223) | review_status declined; campaign cancelled if empty | brand emailed with reason | Wired |
| Campaigns/[id] "Make live" | makeCampaignLive (campaign.ts:161) | campaigns.status live | Brand told? | Partial: no email to brand when its requested campaign goes live without a brief accept |
| BrandBriefThread.tsx:24 | sendBriefMessageAsBrand (brand-portal.ts:290) | brief_messages | Slack to team, To-do `brand_message` | Wired |
| BriefThread.tsx:39 | sendBriefMessage (brief.ts:431) | brief_messages | brand emailed | Wired |

### 4.3 Casting, offers, negotiation
| UI | Action | Writes | Next | Result |
|---|---|---|---|---|
| AddCreators.tsx:187 | fillBrief -> sendOffers (campaign.ts:334) | brief_creators, brief_creator_tracking offered (48h), deal_offers, brief_applications shortlisted | creator emailed "offer" (campaign.ts:440-443); appears in /creator/offers with nav badge | Wired. Blocks creators with no login, already invoiced, or waiting on brand (lines 383-399) |
| AddCreators -> askBrandToApprove (campaign.ts:546) | brief_approvals stage "Creator" | brand emailed; shows in /brand/approvals; offers held until yes | Wired |
| BrandApprovals.tsx:28 | respondToApproval | brief_approvals status | Slack; admin To-do `send_offer` on yes | Wired. After yes, offer is manual (not auto-sent) |
| OfferCard.tsx:70 Accept | acceptOffer (offer.ts:46) -> RPC accept_deal | deal accepted, brief_creators decision accepted, agreement row | BCN Slack; creator told "agreement next"; BCN must send agreement | Partial: nothing prompts BCN by email; admin To-do `send_agreement` exists (lib/inbox.ts:17) |
| OfferCard.tsx:128 Suggest fee | suggestFee (offer.ts:100) | offer_state countered, deal_offers row | Slack to team; To-do `counter_offer` | Wired. Blocks final or fixed-fee offers |
| OfferCard.tsx:103 Decline | declineOffer (offer.ts:78) | offer_state declined | Slack; slot frees | Wired |
| BriefPanels.tsx:146 Answer counter | answerCounter (campaign.ts:638) | deal state | creator emailed (offerAnsweredEmail) | Wired |
| Offer expires | expireStaleOffers (campaigns.ts:515) via cron | offer_state expired | creator/admin told | Not wired: no email, no inbox item; countered state also expires if BCN is slow (WR-08) |
| OpportunityDetail.tsx:47 Apply | applyToOpportunity (opportunity.ts:24) | brief_applications | Slack to team; To-do `applicants` | Wired |
| OfferOne.tsx:111 Accept applicant | acceptApplication (campaign.ts:803) -> RPC | agreed at their price | creator emailed | Wired |
| BriefOffers.tsx:169 Decline applicant | declineApplication (campaign.ts:518) | status declined | creator emailed | Wired |
| BriefSlots close / BriefPanels.tsx:27 open | closeBriefToApply, openBriefToApply | briefs.open_for_applications, brief_pricing | Find work visibility | Wired |

### 4.4 Agreement, shipping, script
| UI | Action | Writes | Next | Result |
|---|---|---|---|---|
| CreatorJourney.tsx:436 / :347 | sendMou / uploadAgreement (journey.ts:75,132) | mou_link / mou_file_path, mou_sent_at | creator emailed "agreement ready" | Wired. No check that the deal is accepted (WR-10) |
| AgreementView.tsx:78 / :57 | uploadSignedAgreement / sendSignedAgreementLink (creator-journey.ts:39,88) | signed_mou_path | Slack to team, To-do `check_signed` | Wired |
| CreatorJourney.tsx:557 Accept signed | acceptSignedAgreement (journey.ts:181) | mou_received_at, finalized_at, shares script | creator sees script; script email | Wired |
| CreatorJourney.tsx:529 Ask again | requestNewSignedAgreement (journey.ts:209) | feedback | shown on creator dashboard, no email (by decision journey.ts:230) | Wired (note: creator not emailed) |
| CreatorJourney.tsx:587 Mark signed | receiveMou (journey.ts:237) | mou_received_at | script shared | Wired |
| ScriptShare.tsx:37 | shareScript (brief.ts:572) | deliverables type script | creator emailed on first share | Wired |
| CreatorJourney.tsx:663 / CampaignSheet.tsx:192 | updateShipping (journey.ts:260) | shipping_status, shipped_at/delivered_at | shipped email; delivered sets video due date | Wired. No guard on order or on no-match rows (WR-10). Delivered sends no email |
| CreatorDetailsFields.tsx:153 | markProductReturned (tracker.ts:111) | product_returned_at | nothing | Partial: flag only (WR-24) |
| CreatorJourney.tsx:747 | setVideoDueDate (journey.ts:368) | video_due_date | reminders cron | Wired |

### 4.5 Video, review, brand comments, revisions, approval
| UI | Action | Writes | Next | Result |
|---|---|---|---|---|
| DeliverableSection.tsx:61 | submitDeliverable (deliverable.ts:36) | deliverables (link) pending_admin | Slack, brand emailed (lines 114-121), timeline | Wired. Link, not file (WR-04) |
| BrandVideos.tsx:30 | addBrandVideoComment (video-comments.ts:31) | video_comments | Slack + timeline + To-do `brand_comment` | Wired |
| DeliverableReview.tsx:85 | addBcnVideoComment (video-comments.ts:62) | video_comments | brand sees on next visit | Partial: brand not emailed or notified |
| DeliverableReview.tsx:73 Ask for changes | adminReviewDeliverable rejected (brief.ts:470) | status rejected, feedback | creator emailed (revisionRequestedEmail) | Wired. Brand not told it was passed on |
| DeliverableReview.tsx:73 Approve | adminReviewDeliverable approved | status approved | creator emailed; `notifyIfReadyToInvoice` emails when last piece approved (creatorMoney.ts:246) | Wired. Brand NOT notified of approval (WR-07) |
| CreatorJourney.tsx:828 Mark complete | markCreatorCompleted (journey.ts:308) | completed_at | creator emailed | Wired; blocked until all approved |

### 4.6 Usage rights, invoice, payout, closure
| UI | Action | Writes | Next | Result |
|---|---|---|---|---|
| none | none | none | per-campaign usage rights / duration / exclusivity captured and shown to brand and creator | Missing (WR-05). lib/agreement.ts:164-183 says "unless the Brief states otherwise" but the brief has no such field |
| SendInvoice.tsx:35 | sendInvoice (offer.ts:164) | invoices (sent) | Slack to team; admin To-do `invoice`; creator sees invoice | Wired. No email to finance/owner |
| CampaignActions.tsx:164 Send back | returnInvoice (campaign.ts:905) | status returned + reason | creator emailed; can resend | Wired |
| CampaignActions.tsx:164 Record payment | recordPayment (campaign.ts:931) | payments row; DB marks invoice paid; brief_creators.payment_completed_at | creator emailed with UTR | Wired. Any admin role (WR-02) |
| DropCreator.tsx:23 / :78 | dropCreator / recordSettlement (campaign.ts:845,874) | RPC; settlement fields | creator emailed; slot frees | Wired (owner only) |
| CampaignActions.tsx:24 Complete | completeCampaign (campaign.ts:196) | campaigns.status completed; closes briefs; declines waiting applicants | applicants emailed | Wired. Brand and creators on the campaign not emailed |
| CampaignActions.tsx:62/79 Pause/Resume | pauseCampaign/resumeCampaign (campaign.ts:233,250) | status; offer clocks extended | creators emailed | Wired. Brand not told |
| CampaignActions.tsx:110 Cancel | cancelCampaign (campaign.ts:290) | status cancelled, offers withdrawn | creators emailed; brand emailed only for pending requests | Partial |
| CampaignActions.tsx:101 Reopen | reopenCampaign (campaign.ts:273) | status live | nobody told | Partial |
| SettingsPanel.tsx:80 creator Close account | deactivateAccount (creator-settings.ts:63) | creators status rejected, login blocked | BCN told, deals handled | Not wired: no guard, no team notice (WR-03) |

### 4.7 Notification channels (what exists)
- Creator: email only (queueEmail, lib/email.ts:92), no in-app notification centre; nav badge only for waiting offers (creator layout.tsx:56).
- Brand: email for brief reviewed/returned/message/creator profiles/video submitted (lib/emails/brand.ts, brief.ts); badge for pending approvals.
- Admin: Slack via notifyTeam + derived To-do (no stored notifications).
- Email is best effort in the background (lib/background.ts); failure is logged to email_log and system health (email.ts:50-57); no retry or outbox. Not verified: Resend domain and `RESEND_FROM_EMAIL` (default is `onboarding@resend.dev`, email.ts:6).

---------------------------------------------------------------------------
## 5. STATUSES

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

---------------------------------------------------------------------------
## 6. MOCK / HARDCODED / PLACEHOLDER / DEAD

TODO/FIXME/HACK/lorem/"coming soon": 0 hits in app, components, lib, content, styles (grep). Only vitest `vi.mock` hits.

Hardcoded content:
- components/home/LandingHero.tsx:14-16: "1000+ Creators on our roster", "38 Brands worked with", "15 days To pay every creator". Not tied to data. /public/media/brands has 35 files (34 distinct logos; arks and arks-on-dark are the same brand), LandingBrands.tsx:160 says "34 brands". Contradiction 34 vs 38 (WR-17).
- `15 days` pay promise also appears in email/UI copy (lib/nextStep.ts, offer.ts:224). It is a policy, not enforced by code.
- Support address brew@blackcoffee.media hardcoded in 9 places (brand-inquiry.ts:16, unified-auth.ts:76,87, login/page.tsx:14-16, creator-messages.ts:24, email.ts:9, instagram-data-deletion/page.tsx:45).
- Legal: BCM address and agreement text lib/agreement.ts (306 lines); privacy/terms are static JSX.
- content/memes.ts and components/shared/MemeSlot.tsx: meme placeholders on the "application in review" screen (PendingStage.tsx).
- BILL_TO constant in InvoiceDocument.tsx.

Dead links: scripted check of every `href=`, `redirect()`, `push()`, `revalidatePath()` string literal against the real route tree: no dead internal link (one regex hit `/brand/briefs/` at deliverable.ts:125 is a template prefix). Redirect-only pages with no inbound links: /admin/finance, /admin/action-required. /admin/briefs and /admin/briefs/requests are reachable only from back links and health (lib/health/journeys.ts:148).

Unused exports (no importer anywhere in app, components, lib, scripts; tests excluded):
- app/actions/health.ts:64 `resolveAllSystemEvents` (an action no UI calls)
- lib/emails/creator.ts:63 `shortlistedEmail`, :168 `paymentCompletedEmail`
- lib/teamUpdates.ts:82 `invoiceSentUpdate` (invoice Slack message is built inline instead)
- lib/data/brief.ts `getApplicationsForBrief`; lib/data/campaigns.ts `listInvoices`; lib/data/admin.ts `getNotesFor`; lib/data/operations.ts `getMessagesForBriefs`; lib/data/options.ts `OPTION_LIST_LABELS`
- lib/nextStep.ts `brandBriefStatus`, `brandNextStep`, `brandBriefPhase` (tested but not used by UI)
- lib/journeyStage.ts `NO_DELIVERABLES`; lib/languages.ts:32 `isRtlLanguage`; lib/utils.ts `makeId`; lib/tracker.ts `EMPTY_TRACKING`; lib/agreement.ts `AGREEMENT_EFFECTIVE_DATE`; lib/auth/messages.ts `OWNER_ONLY_MESSAGE`; lib/animation/gsapConfig.ts `EASE`; lib/animation/useReveal.ts `useRevealGroup`; components/shared/MultiSelect.tsx `SingleSelect`
- Unused types: lib/types.ts CreatorInsert, CreatorUpdate, BrandInsert, BriefInsert, BriefCreator, AgreementAcceptance, BriefApplication, CampaignFinance; lib/schemas/brief.ts `BriefDetailsInput`; lib/schemas/campaign.ts `OfferLine`.
- Duplicate: `setBrandPassword` exists twice (app/actions/brand-auth.ts:125 used by create-password; app/actions/brand-settings.ts:20 used by Settings, whose doc says "the password admin originally set", stale). The second does not stamp `password_set_at`.
- Stale comment: tracker.ts:165 mentions `addManyToShortlist` which does not exist.
- Legacy still shipped: `/api/agreements/.../invoice` reading `brief_creator_tracking.invoice_link` (route.ts:40-44) with `lib/data/deliverable.ts:185`, `lib/data/tracking.ts:54`; invoice flow moved to `invoices` table.
- Repo clutter outside scope but in git: prototype/, prototype-admin/, prototype-brand/, prototype-brand-ideas/, prototype-creator/, prototype-journey/ (178 tracked files). tsconfig.json:22 includes `**/*.ts` so any TS in them is type-checked: Not verified whether any exists.

Environment-dependent fallbacks: `isMissingSchema` appears 105 times and 44 "needs migration" messages (grep). Pages return "nothing yet" instead of failing when a migration is missing (lib/data/schemaGuard.ts:1-14). Useful during rollout, but it hides real failures once all migrations are applied (WR-11). Not verified: which migrations are applied in production (0063 is the latest in supabase/migrations).

---------------------------------------------------------------------------
## 7. DESIGN-RULE VIOLATIONS (owner decisions)

| Rule | Result | Counts / locations |
|---|---|---|
| No emojis in source | PASS | ripgrep `\p{Extended_Pictographic}` over app, components, lib, content, styles: 0 matches |
| No em dashes (U+2014) in copy | PASS | 0 matches for the em dash in app, components, lib, content, styles. 4 en dashes (U+2013) exist: AllCreators.tsx:299, FollowersRange.tsx:15, Pager.tsx:5,19 (number ranges, not copy dashes) |
| No dashed borders | PASS | grep `dashed` in app, components, styles: 0 |
| No lucide-react | FAIL | 45 import lines in 45 files: components/admin 13, shared 17, creator 9, brand 3, home 1 + hero3d 2; ~50 distinct usages. Also a dependency (package.json: `lucide-react ^1.33.0`). Samples: AdminSearch.tsx:5, UnifiedLoginForm.tsx:5, DeliverableSection.tsx:5, CreatorJourney.tsx:5 (7 icons, `LucideIcon` type). Most used: Check 8, X 7, Plus 5, ExternalLink 5, ChevronDown 5, ArrowRight 5 |
| Hex/px only in the token file | FAIL | CSS hex outside styles/tokens.css: 48 in 8 files: HomePage.module.css 32 (landing palette lines 9-23), ReelPlayer 6, admin.module.css 4 (:960, :1087, :1410, :1598 `#a78bd4`), LandingReelWall 2, FilePreview 1, DocPreview 1, HeroRing 1, brand.module.css 1 (:793). TS/TSX hex: 29 in 10 files: lib/emails/layout.ts 8, app/global-error.tsx 6 (inline style, lines 25-60), lib/emails/brand-inquiry.ts 4, lib/email.ts 3, app/page.tsx 2, app/brands/page.tsx 2, others 1 (emails need inline colours; global-error cannot load CSS). `rgba(` in CSS outside tokens: 32. px in CSS: 458 lines with a px value other than 1px (app, components css); admin.module.css 123 px tokens, DashboardShell 41, creator 41, brand 36, campaigns 36. tokens.css itself comments "Do not hardcode a hex/px value in a component" (line 3) |
| Single CSS tokens file | FAIL | Tokens live in 5 places: styles/tokens.css (87 lines), styles/typography.css (90, fonts and type scale), app/globals.css:167 `:root` (sileo vars), components/home/HomePage.module.css:9-23 (`--lp-*` landing palette and fonts, duplicates the colour system with orange `#f2802e`), components/admin/admin.module.css:1580-1606 (`--who`), DashboardShell.module.css:8-13 (`--portal-*`, `--font-display` override). Two visual themes (dark warm accent `#c4a370` in tokens.css vs orange `#f2802e` landing), both used by portals through `--lp-*` references |
| Noto Sans / native script | PARTIAL | Layout loads Noto Sans subsets for Devanagari, Tamil, Telugu, Bengali, Gujarati, Malayalam, Gurmukhi, Kannada, Arabic (app/layout.tsx:9-17, 52-60; stack in styles/typography.css:12-24). Languages list has 14 labels in native script (lib/languages.ts:21-36). Odia (lib/languages.ts:34) has no matching Noto subset, so it falls back to system font. Assamese uses the Bengali script (covered). CreatorPreview.tsx:90 prints `titleCase` English names instead of `languageLabel`, so the same data shows two ways. `dir="rtl"` handled for Urdu in MultiSelect/OptionTile/ListsEditor. `isRtlLanguage` unused |
| Multi-language product | NONE | `<html lang="en">` (layout.tsx:77), no i18n library in package.json, no translation files. Languages exist only as a creator profile attribute (shoot languages), not UI translation |
| CSS Modules vs other styling | MIXED | 74 `.module.css` files + 3 global CSS (globals.css, tokens.css, typography.css) + utility classes `u-*` (globals.css) used in TSX. No Tailwind, no styled-components. 45 inline `style={{}}` usages in 27 TSX files (e.g. CreatorJourney.tsx:229 `style={{ marginTop: '0.8rem', borderTop: '1px solid var(--bcm-line)' ... }}`) and global-error.tsx. admin.module.css is 2,154 lines |
| Product name | MISMATCH | "blackcoffee network" appears 87 times in 75 files (every page title, e.g. app/layout.tsx:66, email FROM lib/email.ts:6) while the product name decided is BCN. Needs owner decision |
| Toasts via lib/toast.ts | PASS | sileo mounted once (app/layout.tsx:80), `toast.action/result` used in client components |

---------------------------------------------------------------------------
## 8. FINDINGS (ranked)

Critical: none found within the wiring scope. Every lifecycle hop has code. The most serious items are High.

### High
- **WR-01 Self-serve brand sign-up is live and linked.** /brand/signup (app/brand/signup/page.tsx), link at app/login/page.tsx:28, action app/actions/brand-auth.ts:45, middleware allows it signed-out (middleware.ts:31-36). Stated decision: brand accounts created only from admin. Impact: anyone can create `brands` rows and auth users (inactive, rate limit 5/hour per IP), floods To-do `brand_signup` (lib/data/inbox.ts:322), inconsistent with enquiry-then-admin flow. Fix: remove the link and route (redirect to /brands#contact), keep `createBrand`. Needs owner OK (D1).
- **WR-02 Admin roles are two (owner/team), not the four decided.** lib/admin/roles.ts:8-24. No HR/finance role, no "executors see only their own work": any `team` user can record payments and return invoices (campaign.ts:905,931 use `getAdminSession`), export CSV (payments/export/route.ts:11), see every campaign. Only PAN/bank, drop creator, health and team are owner-only. `briefs.owner_email` exists (brief.ts:396) but is not used to scope visibility. Fix: extend role enum, add per-role checks in actions and queries (D2).
- **WR-03 A creator can close their own account with live commitments.** creator-settings.ts:63-82: no check for accepted deals, open offers, unsent or unpaid invoices; no Slack/email to BCN; sets `status='rejected'`, which blocks completing the campaign (`unpaid_creators` blocker, campaign.ts:211) and removes them silently. Fix: refuse while any deal is accepted/offered or invoice unpaid, notify team, require BCN confirmation (D5).
- **WR-04 "Video upload" is a pasted external link.** deliverable.ts:26,47; DeliverableSection.tsx:121-126 placeholder "Paste a link to the video (Drive, or YouTube unlisted)". No storage, no Cloudflare Stream anywhere (grep: no matches in app, components, lib, package.json) although CLAUDE.md lists it in the stack. Impact: BCN approves, brand receives and invoices are paid against a link the creator can still edit or delete; brand "Videos" and creator "Approved work" are lists of third-party URLs; no preview/transcoding. Fix: store approved finals (Supabase Storage or Stream), keep link for drafts (D3).
- **WR-05 Usage rights are not a product feature.** No field in lib/schemas/brief.ts or campaign.ts; lib/agreement.ts:164-183 and app/terms/page.tsx:150-212 depend on a "Mandate" or "unless the Brief states otherwise"; landing promises "usage rights agreed upfront" (LandingServices.tsx:16, LandingProcess.tsx:27, AuthPageShell.tsx:36). Impact: duration/exclusivity/paid-ads rights can't be set, shown to creator before accepting, or tracked. Fix: add usage fields to brief and show in offer and agreement (D4).
- **WR-06 Brand enquiry cannot be converted to a brand account.** components/admin/LeadsList.tsx:151-168 only emails or changes status. Staff retype everything into BrandForm. Fix: "Create brand from lead" prefilling name/email/phone and marking lead contacted (D7).

### Medium
- **WR-07 Brand is not told about key events.** No brand email when BCN approves a video (brief.ts:518-537 emails the creator only), replies on a video comment (video-comments.ts:73-79), pauses/completes/reopens a campaign (campaign.ts:233,196,273), cancels a non-pending brief, or drops a creator. Brand only sees changes on next visit. Fix: add brand emails (D6).
- **WR-08 Offers expire silently.** campaigns.ts:515-538 sets `expired` with no email or inbox item for creator or BCN; a creator's counter also expires if BCN does not answer in 48h (campaign.ts:701 sets 48h; effectiveState treats countered as expirable, campaigns.ts:129 and test lib/campaigns.test.ts:44). Only a "closing in 24h" email exists (reminders.ts). Cron runs once a day. Fix: email creator and add To-do item `offer_expired`.
- **WR-09 Statuses defined but never set (dead branches).** invoices `approved`/`void`; campaigns `draft`; deliverables `pending_brand`, `rejected_by=brand`; brief_creators.decision `rejected`; payments `payout`, `initiated`, `failed`. About 20 read sites keep them alive. Fix: confirm DB never sets them (Not verified), then remove or document.
- **WR-10 Missing transition guards in admin actions.** sendMou/uploadAgreement (journey.ts:75-165) without deal check; updateShipping (journey.ts:260-306) returns success when no row matched and has no order rules; reviewCreator/updateBrand/deactivateAccount without live-work checks (see section 5). Fix: add `offer_state='accepted'` / `decision` conditions and `.select()` row checks.
- **WR-11 105 `isMissingSchema` fallbacks and 44 "needs migration" strings.** Pages show "nothing yet" if a table is missing instead of failing loudly (schemaGuard.ts:1-14). Fix: once production schema is confirmed at 0063, remove the fallbacks so errors surface (D15).
- **WR-12 lucide-react** used in 45 files against the owner's decision (section 7). Fix: replace with a small local SVG icon set, remove dependency.
- **WR-13 Tokens not in one file.** Five locations (section 7); landing theme redefines the colour system. Fix: move `--lp-*` and `--portal-*`, `--who` into styles/tokens.css, one palette (D9).
- **WR-14 Hardcoded hex/px and inline styles.** 48 CSS hex, 29 TS hex, 458 non-1px px lines, 45 inline `style={{}}`, 32 `rgba(` outside tokens. Fix: replace with tokens during consolidation.
- **WR-15 Brand and creator "Settings" are thin.** Brand settings = password only (SettingsPanel.tsx:57); no contact edit, no company profile, no notification choices. Label Partial.
- **WR-16 Product name vs "blackcoffee network"** in 87 places (D10).
- **WR-17 Unverifiable marketing numbers** on landing (LandingHero.tsx:14-16) and logo count mismatch 34 vs 38 (D11).
- **WR-18 Legacy surfaces still shipped.** /admin/briefs and /admin/briefs/requests (not in nav), /admin/finance and /admin/action-required (redirect only), invoice kind in agreements API (route.ts:22,40), "Send to brand for approval" at any stage (CreatorJourney.tsx:175-277, approvals.ts:31) that gates nothing, two creator campaign pages (/creator/briefs/[id] and /creator/campaigns/[id]), `brand.home`/`brand.dashboard` redirects (home/page.tsx, dashboard/page.tsx), CreatorJourney.tsx at 1,127 lines. Fix: retire after confirming nothing links to them (D12).
- **WR-19 Email delivery is best effort.** queueEmail runs in background (email.ts:92) with no retry or outbox; missing RESEND_API_KEY makes every email a silent no-op (email.ts:67-70, returns false); default From is `onboarding@resend.dev` (email.ts:6). Failures only surface in System health (owner-only). Fix: confirm env, add retry or alert on failed approval/offer/invoice emails.

### Low
- **WR-20 Odia font missing** (lib/languages.ts:34 vs app/layout.tsx:9-17); `CreatorPreview.tsx:90` uses English names; `isRtlLanguage` unused.
- **WR-21 `requireBrand` does not require a set password** (lib/auth/current.ts:88-93) unlike `requireCreator` (line 75). A brand arriving via the emailed link can skip /brand/create-password and use the portal with no password.
- **WR-22 No loading/error file for public and pre-portal pages** (login, apply, agreement, create-password, waiting, admin/set-password); no Suspense anywhere so each page blocks on all its data.
- **WR-23 Large files** (section 2): CreatorJourney 1,127; admin.module.css 2,154; campaign.ts 970; 4 more TSX over 500.
- **WR-24 Product return is a flag only** (tracker.ts:111-137): no creator or brand message, no reminder, no inbox item; Delivered sends no email (journey.ts:286-288 emails Shipped only).
- **WR-25 Stack documentation mismatch.** CLAUDE.md lists Cloudflare Stream and react-hook-form/GSAP; Stream absent (WR-04). react-hook-form is a dependency (package.json) but many forms use plain state: not counted.
- **WR-26 Dead code** listed in section 6 (about 25 unused exports, duplicate `setBrandPassword`, stale comments).
- **WR-27 Offer accept does not alert BCN by email**, only Slack (offer.ts:73); `invoiceSent` also Slack only (offer.ts:220). If Slack webhook is unset (Not verified) accepted offers and invoices would only appear in the derived To-do.
- **WR-28 Legacy-removal cleanup of `prototype*` folders** (178 tracked files) before launch.

### Decisions needing the owner (options, recommendation)

| ID | Question | Options | Recommendation |
|---|---|---|---|
| D1 | Brand self-signup (WR-01) | (a) remove route and links; (b) keep, but only via admin-approved invite | (a). Matches the decision; leads -> brands is the path |
| D2 | Admin roles (WR-02) | (a) keep owner/team; (b) four roles: owner, founder, HR/finance, executor, with executors limited to briefs where `owner_email` = them | (b), executors scoped by `owner_email`, finance actions restricted to owner/founder/HR |
| D3 | Video storage (WR-04) | (a) keep links; (b) upload finals to Supabase Storage; (c) Cloudflare Stream for finals | (c) for approved finals, links allowed for drafts; (a) only if brands accept link risk |
| D4 | Usage rights (WR-05) | (a) offline "Mandate"; (b) fields on brief: duration, exclusivity, paid-ads/Spark, territory, shown in offer, agreement and brand view | (b) |
| D5 | Creator account closure (WR-03) | (a) allow always; (b) block while live work, notify BCN | (b) |
| D6 | Brand notifications (WR-07) | none / key events / all | key events: video approved, campaign completed/paused, creator dropped |
| D7 | Lead to brand (WR-06) | (a) manual; (b) button creating brand and marking lead | (b) |
| D8 | Icons (WR-12) | keep lucide / inline SVG set | inline SVG set, remove dependency |
| D9 | One token file (WR-13) | merge landing and portal palettes / keep two themes in one file | one file, two named theme blocks |
| D10 | Name (WR-16) | BCN / "blackcoffee network" / both | one wordmark; replace page titles and email From |
| D11 | Landing stats (WR-17) | keep static numbers / compute / remove | remove or source from DB; reconcile logos |
| D12 | Legacy removal (WR-18) | delete listed legacy routes and the "Send to brand for approval" side feature | delete after one real-journey test |
| D13 | Offer expiry (WR-08) | silent / email creator / email creator + To-do | email creator + To-do |
| D14 | Creator rejection email | none (current) / templated message | owner call: current code deliberately sends nothing (review.ts doc) |
| D15 | Migration fallbacks (WR-11) | keep / remove | remove once prod schema confirmed (needs a production check, which this audit did not do) |

---------------------------------------------------------------------------
## Not verified (explicit)
- Live database state, applied migrations, RLS policies beyond the migration files read (0016, 0050, 0057 excerpts).
- Env/config: RESEND_API_KEY, RESEND_FROM_EMAIL, CRON_SECRET, Slack webhook, INSTAGRAM_APP_ID/SECRET, Upstash rate limit, Vercel cron registration.
- Whether DB code (not app code) ever sets invoice `approved`/`void`, campaign `draft`, brief_creators `rejected`.
- Visual rendering, responsive behaviour, accessibility; no pages were opened in a browser.
- `docs/audit/work/typecheck.txt` was not used or evaluated.
