# Server layer and security audit (read-only)

Scope: middleware, instrumentation, next.config, app/actions (34 files, 108 exported actions), route handlers, auth, admin session, Supabase clients, lib/data, schemas, emails, rate limiting, payout crypto, scripts, CI. Everything below was read in code; claims are `file:line`. "Not verified" means it depends on live config (Supabase dashboard, Vercel env, live DB) that is not in the repo. Existing docs were not used as evidence. Audit date 2026-12-08, branch `audit/cleanup`. No file other than this one was created or changed; the app was not run.

---

## 0. Headline

- No exposed keys, no unprotected admin route, no open endpoint that writes data without a gate was found. `.env.local` is untracked (`.gitignore`), `node scripts/check-secrets.mjs --all` reports 909 files clean, and `git log -G` on the secret patterns (JWT, `sb_secret_`, Resend, Slack webhook, scrypt hash, private key) found no hits in all 64 commits.
- All 108 server actions check who is calling inside the action body (table 1a). Nothing relies on middleware or UI hiding.
- Weak spots are design-level: payout encryption silently degrades to plaintext, the admin sign-in code is written to the email log, two SECURITY DEFINER functions are callable by anyone with the anon key, public forms have no CAPTCHA and can be used to send BCN-branded mail to any address, and the documented "sign-in alert" does not exist.
- **Cloudflare Stream is not used anywhere in the code.** It appears only in `CLAUDE.md:23`. See 1e.

---

## 1. INVENTORY

### 1a. Server actions

Legend. Auth: `ADMIN` = `getAdminSession()` (any active staff, role looked up live in DB each request, `lib/admin/guard.ts:15-23`); `OWNER` = `getOwnerSession()` (`guard.ts:26-29`); `CREATOR` = `getApprovedCreator()` (status must be `approved`, `lib/auth/current.ts:98-101`); `BRAND` = `getActiveBrand()` (status `active`, `current.ts:103-107`); `PUBLIC+RL` = no login, rate limited. Zod = schema parse; "manual" = hand-written checks; none of the schemas use `.strict()` (grep: zero `.strict()`/`.passthrough()` in app or lib), so extra keys are silently dropped, not rejected. "Session client" = Supabase client running as the caller, so RLS applies; "service" = service role, RLS bypassed. Every action ends with `revalidatePath` unless noted (141 calls in actions).

**Public / auth**

| File:line | Function | Who | Check (line) | Validation | Tables written | Side effects |
|---|---|---|---|---|---|---|
| unified-auth.ts:37 | unifiedSignIn | PUBLIC+RL | IP 10/10min (39) | Zod email/password/code (17-21) | staff cookie, or Supabase session + `bcn_role` cookie | admin: emailed code (signIn.ts:30-50); flash toast; redirect to role home |
| auth.ts:46 | sendPasswordResetLink | PUBLIC+RL | IP 3/10min (48), email 3/h (73) | Zod email | auth (generateLink), `email_log` | reset email; same reply either way, except "couldn't send" only for real accounts (77,83) |
| auth.ts:88 | signOut | anyone | none needed | none | cookie only | flash, redirect |
| admin-auth.ts:11 | adminSignOut | anyone | verifies cookie (14) | none | `admin_session_cutoffs` (service) | ends all sessions issued before now |
| application.ts:41 | submitApplication | PUBLIC+RL | IP 5/10min (43) | Zod creatorApplicationSchema | auth.users, creators, creator_categories, creator_social_profiles, creator_sample_links, creator_instagram (claim) (service) | applicant email, Slack, "already registered" email |
| brand-auth.ts:45 | brandSignUp | PUBLIC+RL | IP 5/h (47) | Zod (24-28) | auth.users, brands (status `inactive`) (service) | Slack, "already registered" email |
| brand-auth.ts:125 | setBrandPassword | any Supabase session | getAuthUserId (130), no status check | min 8 chars | auth password, brands.password_set_at | redirect |
| brand-inquiry.ts:29 | submitBrandInquiry | PUBLIC+RL | IP 5/10min (31), honeypot (45) | Zod (lib/schemas/brand-inquiry.ts) | leads (service) | emails to every owner (reply-to = submitter) and a confirmation to the submitter |
| email-check.ts:21 | emailHasAccount | PUBLIC+RL | IP 20/10min (26) | Zod email max 254 | none | returns taken yes/no (deliberate enumeration, header 16-19) |
| staff.ts:112 | setStaffPassword | PUBLIC (signed link) + RL | IP 10/15min (113); invite token HMAC + single-use via `password_set_at` version (118-130) | Zod, min 12 chars | staff_accounts.password_hash (service) | none |
| health.ts:21 | reportClientError | PUBLIC+RL | IP 20/h (24) | Zod, max lengths | system_events via RPC | none |

**Admin: team, health, leads, lists, search**

| File:line | Function | Who | Check | Validation | Tables | Side effects |
|---|---|---|---|---|---|---|
| staff.ts:42 | addStaffMember | OWNER (43) | role | Zod | staff_accounts | invite email with 3-day signed link |
| staff.ts:71 | resendStaffInvite | OWNER (72) | role | id unvalidated (string) | none | invite email |
| staff.ts:86 | updateStaffMember | OWNER (87) | role; cannot edit self (96) | Zod partial; id unvalidated | staff_accounts | none |
| health.ts:34 / 51 / 64 | resolveSystemEvent / sendTestTeamUpdate / resolveAllSystemEvents | OWNER | role | uuid check (37) | system_events | Slack test post |
| leads.ts:16 | setLeadStatus | ADMIN (17) | any staff | status is a TS union only; **no runtime check** and id unvalidated | leads | none |
| lists.ts:48,85,97,109 | add/rename/setActive/moveListItem | ADMIN | any staff | Zod enum + uuid + label 1-80 | categories, content_styles, option_items | none |
| search.ts:24 | adminSearch | ADMIN (25) | any staff | strips PostgREST specials (17) | read only | none |

**Admin: creators, brands**

| File:line | Function | Who | Check | Validation | Tables | Side effects |
|---|---|---|---|---|---|---|
| review.ts:44 | reviewCreator | ADMIN (45) | any staff | Zod uuid+enum | creators.status, auth ban | approval email with password link |
| admin-creator.ts:16 | previewCreator | ADMIN (17) | any staff | none | read | none |
| admin-creator.ts:32 | updateCreatorProfile | ADMIN (36) | any staff | Zod adminCreatorEditSchema; creatorId unvalidated | creators, creator_categories (delete-all then insert, 70-78, not atomic) | none |
| admin-creator.ts:93 | inviteCreator | ADMIN (94) | any staff | none | auth.users, creators.auth_user_id | set-password email |
| brand.ts:35,93,117 | createBrand / sendBrandAccessLink / updateBrand | ADMIN (38,94,121) | any staff | Zod; brandId unvalidated | brands, auth user email/ban | set-password or reset email |

**Admin: campaigns, briefs, deals, money** (all `ADMIN` unless noted; "any staff" means team role included, matching `lib/admin/roles.ts:12-21`)

| File:line | Function | Guard line | Validation | Notes |
|---|---|---|---|---|
| campaign.ts:98 / 131 | createCampaign / updateCampaign | 99 / 132 | Zod campaignSchema | campaigns, campaign_finance (budget) |
| campaign.ts:161,196,233,250,273,290 | makeCampaignLive, completeCampaign, pauseCampaign, resumeCampaign, reopenCampaign, cancelCampaign | 162,197,234,251,274,291 | id strings, pause reason Zod | status moves; DB rules via `campaign_blockers`; emails to creators and brands |
| campaign.ts:334 | sendOffers | 335 | Zod sendOffersSchema (uuid, fees 0-10M) | brief_creators, brief_creator_tracking, deal_offers; offer email; non-transactional multi-step (401-445) |
| campaign.ts:467,493,518 | openBriefToApply, closeBriefToApply, declineApplication | 468,494,519 | Zod / ids | brief_applications; decline emails |
| campaign.ts:546 | askBrandToApprove | 547 | Zod | brief_approvals; brand email |
| campaign.ts:605 | setAgreedFee | 606 | Zod uuid + fee (596-597) | deal fee |
| campaign.ts:638 | answerCounter | 639 | Zod | accept goes through RPC `accept_deal` (service-role only grant) |
| campaign.ts:753,803 | fillBrief, acceptApplication | 754,804 | Zod; RPC `accept_application` | |
| campaign.ts:845 | **dropCreator** | **OWNER (846)** | Zod | RPC `drop_creator`; email to creator |
| campaign.ts:874,905,931 | recordSettlement, returnInvoice, recordPayment | 875,906,932 | Zod | payments insert; email to creator with UTR |
| brief.ts:105,146,181,223,271,351,377,396,413,431,470,572,598 | createBrief, uploadBriefReferenceAsAdmin, returnBriefToBrand, declineBriefRequest, updateBrief, removeFromShortlist, deleteBrief, setBriefOwner, addBriefNote, sendBriefMessage, adminReviewDeliverable, shareScript, shareScriptToMany | 106,147,182,224,277,356,378,397,414,432,477,581,604 | mixed Zod and manual; `brandId` argument is client-supplied and never compared to the brief's real brand (used for emails and revalidate: 326,438) | |
| journey.ts:75,132,181,209,237,260,308,340,368 | sendMou, uploadAgreement, acceptSignedAgreement, requestNewSignedAgreement, receiveMou, updateShipping, markCreatorCompleted, undoCreatorCompleted, setVideoDueDate | 81,133,186,215,238,267,313,345,374 | manual; uploadAgreement takes briefId/creatorId/brandId straight from FormData and builds the storage path from them (agreements.ts:59) | |
| tracker.ts:63,111,168 | saveCreatorDetails, markProductReturned, matchCreatorList | 69,117,169 | Zod (36-52); product links http(s) only | |
| approvals.ts:31 | sendBriefApprovalRequest | 39 | manual; IDs unvalidated | brief_approvals |
| creator-messages.ts:56,93 | replyToCreator, markCreatorThreadRead | 57,94 | Zod body max 4000 | email to creator (text stays in portal) |
| video-comments.ts:62,83 | addBcnVideoComment, listVideoComments | 63,84 | Zod body max 1000 | |

**Creator** (all `CREATOR`, ownership comes from the session's creator id, never from the client)

| File:line | Function | Check | Writes via | IDOR note |
|---|---|---|---|---|
| address.ts:16 | upsertShippingAddress | 17 | session (RLS) | own row |
| agreement.ts:15 | acceptAgreement | 16 | session | own row |
| payout.ts:19 / 51 | upsertPayoutDetails / saveInvoiceDetails | 20 / 52 | session (RLS 0024:33) | own row; encrypts account and PAN (33,35) |
| profile.ts:29 | saveProfile | 33 | session + service for creator_categories (53-65) | scoped to creator.id; ids are uuid-validated so the `not in (...)` string (64) is safe |
| instagram.ts:17 | disconnectInstagram | 18 | service | scoped to creator.id |
| creator-settings.ts:31 / 63 | setCreatorPassword / deactivateAccount | 35 / 64 | auth updateUser; service for status+ban (68,73) | no current-password check on change |
| creator-messages.ts:32 | sendCreatorMessage | 35 | session insert; briefId unvalidated | RLS is the only check that the creator is on the brief |
| creator-journey.ts:39 / 88 | uploadSignedAgreement / sendSignedAgreementLink | 40 / 89 | service, filtered `.eq('creator_id', creator.id)` (51, 101) | good; file stored before the row update succeeds (59-67) |
| deliverable.ts:36 | submitDeliverable | 42 | session insert/update | if no deal row exists it falls through to RLS (62); Zod link, `isHttpUrl` (47) |
| offer.ts:46,78,100,164 | acceptOffer, declineOffer, suggestFee, sendInvoice | 47,79,101,165 | service, every read/write filtered by creator.id (30-31, 88, 126-128, 179) | good |
| opportunity.ts:24 | applyToOpportunity | 25 | session insert; RLS re-checks open brief and approved creator | |

**Brand** (all `BRAND`)

| File:line | Function | Check | Ownership |
|---|---|---|---|
| approvals.ts:78 | respondToApproval | 84 | RLS only (0035:42-56 verified): update filter is `.eq('id', approvalId)` with no brand id (89-92) |
| brand-portal.ts:47 | updateBriefAsBrand | 52 | RLS only (0020:12-15) plus guard trigger; no explicit brand_id filter (54-58) |
| brand-portal.ts:120,176 | submitBriefAsBrand, saveBrandBrief | 127,181 | brand id from session; campaign checked with `.eq('brand_id', brand.id)` (135); update by RLS |
| brand-portal.ts:220 | deleteBrandDraft | 222 | explicit `.eq('brand_id', brand.id)` (226) |
| brand-portal.ts:249,274 | uploadBriefReference, removeBriefReference | 251,277 | `editableOwnBrief` explicit brand match (238-243); 5 files max (257) |
| brand-portal.ts:290 | sendBriefMessageAsBrand | 296 | RLS only (0042:43-51); briefId unvalidated |
| brand-settings.ts:20 | setBrandPassword (duplicate of brand-auth.ts:125) | 25 | own identity |
| video-comments.ts:31 | addBrandVideoComment | 32 | explicit chain deliverable -> brief -> brand (39-42), uuid check (36) |

Coverage check: a script over `export async function` bodies found a guard (`getAdminSession`, `getOwnerSession`, `getApprovedCreator`, `getActiveBrand`/`currentBrand`/`editableOwnBrief`, `getAuthUserId`, or `checkRateLimit`) in 106 of 108. The two without are `adminSignOut` and `signOut`, which need none.

Server actions are reachable by POST from any URL, because the `Next-Action` id is resolved globally, so middleware path rules do not protect them. The in-body checks above are therefore the real boundary, and they exist everywhere.

### 1b. Route handlers, webhooks, cron

| Path | Method | Auth / verification | What it does |
|---|---|---|---|
| /api/cron/instagram (`app/api/cron/instagram/route.ts:15-17`) | GET | `Authorization: Bearer ${CRON_SECRET}`, plain `!==` (not timing-safe), 404 if unset or wrong. vercel.json cron `0 3 * * 1` | deletes unclaimed `creator_instagram` rows older than 7 days (21), refreshes up to 200 tokens, re-reads metrics, re-encrypts token with `encryptPayoutValue` (48), logs a health warning |
| /api/cron/offers (`app/api/cron/offers/route.ts:11-13`) | GET | same Bearer check. vercel.json `30 0 * * *` | `expireStaleOffers()`, then `sendReminders()` (emails creators; dedup through `email_log`, `lib/data/reminders.ts:17-23`) |
| /api/webhooks/resend (`route.ts:12-18`) | POST | Svix-style HMAC-SHA256 of `id.timestamp.body`, 5-minute window, timing-safe (`lib/health/resendWebhook.ts:13-26`); 404 if `RESEND_WEBHOOK_SECRET` unset | records bounces/complaints into system_events (domain only, no address) |
| /api/instagram/connect (`route.ts:14-24`) | GET | public; nonce in signed httpOnly cookie, 10 min | redirect to Instagram OAuth |
| /api/instagram/callback (`route.ts:19-85`) | GET | state must equal signed cookie nonce (31); `from=profile` also needs an approved creator session (60) | code exchange, stores token encrypted, upserts `creator_instagram` and `creator_social_profiles`; apply flow sets a signed claim cookie |
| /api/instagram/deauthorize (`route.ts:13-25`) and /data-deletion (`route.ts:16-29`) | POST | Meta `signed_request`: HMAC-SHA256 with app secret, timing-safe, `algorithm` checked (`lib/instagram.ts:233-248`); id must be digits | deletes token and metrics for that Instagram id |
| /api/agreements/[briefId]/[creatorId]/[kind] (`route.ts:16-64`) | GET | admin session, or the logged-in creator whose id matches (`me` allowed). Everyone else 404 | 302 to a 60 s signed Storage URL, or to a creator-supplied https link (59) |
| /api/brief-references/[fileId] (`route.ts:13-32`) | GET | admin session, or the brand that owns the brief (explicit join, 22-26); others 404 | 302 to a 60 s signed URL. No brand status check (a turned-off brand with a live session still passes) |
| /admin/payments/export (`app/admin/(portal)/payments/export/route.ts:10-12`) | GET | `getAdminSession()` (any staff incl. team); 401 | payments CSV with formula neutralising (21-23); no PAN/bank |
| /auth/callback (`app/auth/callback/route.ts:24-54`) | GET | one-time token (`verifyOtp`) or PKCE code; `next` through `safeNext` | creates the session, redirect |
| /auth/signout (`app/auth/signout/route.ts:16-38`) | GET | none; ignores `sec-fetch-site: cross-site` (20) | ends Supabase session. It is a state change on GET, mitigated only by that header check |

No handler streams or accepts file uploads; uploads are all server actions (limit 11 MB, `next.config.mjs:49`).

### 1c. Middleware (`middleware.ts`)

- Matcher (160-161): everything except `_next/static`, `_next/image`, `favicon.ico`, `media`, and paths ending in svg/png/jpg/jpeg/gif/webp/mp4/woff/woff2/ico/txt/xml. API and auth routes are matched but fall through (`portalOf` returns null for them, 54-58, 78-79).
- What it does: redirects old login URLs (66-72); lets `/admin/set-password` through (`OPEN_PORTAL_PAGES`, 74); for `/admin/*` verifies the admin cookie signature and expiry only (84-88); for brand/creator pages verifies the Supabase JWT locally with `getClaims` (110), reads the role from a signed `bcn_role` hint cookie or the DB (118-132), and bounces wrong-portal visits.
- It is explicitly "convenience, not the security boundary" (comment 13-15). Verified: every admin, brand and creator `page.tsx` calls `requireAdmin`/`requireBrand`/`requireCreator` or equivalent itself (script over all pages). The only pages without are `admin/action-required` and `admin/(portal)/finance`, both pure `redirect()`, and `admin/set-password` (public by design).
- Gaps worth knowing: (1) middleware accepts any validly signed, unexpired admin cookie, including one from a staff member who was deactivated or signed out; only the page/action guard (`getAdminSession`) catches that. So a deactivated staff member gets redirects wrong at most, never data. (2) On any Supabase check error it returns `response` and lets the page decide (113-116, 123-125): fail-open to the page layer, which is guarded. (3) Matcher exclusion by file extension means a request for `/admin/x.png` skips middleware, but no such page exists.

### 1d. Environment variables (every `process.env.*` in code)

Browser reach: no client component reads `process.env` (grep: all hits are in `app/actions`, `app/api`, `lib/*` server modules, middleware, next.config, scripts). `NEXT_PUBLIC_*` are inlined only into bundles that import them; nothing client-side does, and a grep of the local `.next/static` finds no JWT or secret-name strings. Production build output: Not verified.

| Name | Used at | Browser-reachable? | In .env.example? |
|---|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | supabase/server.ts:15, admin.ts:18, middleware.ts:100, next.config.mjs:14 (put in CSP header, so the project URL is public), health/probes.ts:30,96, data/health.ts:145 | Public by design (appears in CSP response header) | yes |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | server.ts:16, middleware.ts:101, probes.ts:31,97, data/health.ts:146 | Not in client code; treat as public (Supabase design) | yes |
| SUPABASE_SERVICE_ROLE_KEY | `lib/supabase/admin.ts:19` (file has `import 'server-only'`); scripts | No | yes |
| ADMIN_SESSION_SECRET | session.ts:19, loginCode.ts:17 | No (session.ts has no `server-only` but is only imported from server code and middleware) | yes |
| ADMIN_DHRUV_PASSWORD_HASH, ADMIN_NUPUR_PASSWORD_HASH | credentials.ts:16,19,38 (server-only) | No | yes |
| ADMIN_EMAIL_CODES | loginCode.ts:33 (`off` disables the emailed code) | No | yes (commented) |
| RESEND_API_KEY | email.ts:23-24, probes.ts:45, data/health.ts:165,230 | No | yes |
| RESEND_FROM_EMAIL | email.ts:6, probes.ts:71, data/health.ts | No | yes |
| RESEND_WEBHOOK_SECRET | webhooks/resend/route.ts:13 | No | yes |
| UPSTASH_REDIS_REST_URL / _TOKEN | rate-limit.ts:66-67, data/health.ts:221 | No | yes |
| NEXT_PUBLIC_SITE_URL | siteUrl.ts:12,25, data/health.ts:212 | Server only in practice | yes |
| PAYOUT_ENCRYPTION_KEY | payoutCrypto.ts:19, data/health.ts:203 | No | yes |
| SLACK_UPDATES_WEBHOOK_URL | notifyTeam.ts:59, actions/health.ts:54, data/health.ts:182 | No | yes |
| INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET | instagram.ts:23,28,50-51,61,234 | No | yes |
| CRON_SECRET | both cron routes, data/health.ts:192 | No | yes |
| NODE_ENV, NEXT_RUNTIME | many | n/a | n/a (framework) |
| VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL | siteUrl.ts:14-17 | n/a | n/a (Vercel system) |
| FFMPEG_PATH | scripts/compress-reels.mjs:32 | n/a | **no** (script only) |
| OLD_/NEW_DB_URL, *_SUPABASE_URL, *_SERVICE_KEY | scripts/db-move.mjs reads its own file `scripts/db-move/db-move.env`, not `process.env` | n/a | in `db-move.env.example` (gitignored real file) |

Coverage: every app env name is in `.env.example`. Only `FFMPEG_PATH` is missing, and it is a dev script.

### 1e. Third-party integrations

| Service | Where wired | Notes |
|---|---|---|
| Supabase (Postgres, Auth, Storage, RLS) | lib/supabase/{server,admin}.ts, middleware.ts, all actions | Auth used for brands and creators only; admins are not Supabase users. Buckets `agreements` and `brief-references` are private (0039:20-28, 0043:126-135). No browser Supabase client exists (`createBrowserClient` is not used anywhere), so the anon key is used only server side |
| Resend | lib/email.ts:6,20-26,74; webhook route | Email only; `RESEND_FROM_EMAIL` falls back to `onboarding@resend.dev` (email.ts:6) |
| Slack incoming webhook | lib/notifyTeam.ts:59-69 | Team updates; text escaped for Slack (19); includes brand/creator message text and names |
| Upstash Redis | lib/rate-limit.ts:65-86 | Optional; Postgres RPC `rate_limit_hit` is the fallback (112-125), then in-memory |
| Meta / Instagram Login | lib/instagram.ts, api/instagram/*, lib/data/instagram.ts | Business/creator accounts only; token encrypted with the payout key |
| Vercel | vercel.json (region hnd1, two crons), CSP allows vercel.live (next.config.mjs:18,20,27,29), siteUrl.ts | |
| GitHub Actions / Dependabot | .github/workflows/secret-scan.yml, dependabot.yml | Secret scan on every push/PR; npm weekly; Actions ecosystem not in dependabot |
| Google Fonts via `next/font/google` | app/layout.tsx:3-18 (Hanken, Bricolage, JetBrains Mono, Newsreader, Schibsted, 9 Noto Sans scripts) | Self-hosted at build time (CSP comment, next.config.mjs:11-12), no runtime call to Google |
| gsap, lenis, motion | landing hero and reels (components/home/*, components/motion/SmoothScroll.tsx) | UI only |
| sileo | components/shared/AppToaster.tsx, lib/toast.ts | UI only |
| lucide-react | 45 files import it | UI only (note: conflicts with the stated "no lucide" preference; out of this scope) |
| Embedded third-party players | `lib/sampleLinks.ts:19-55`: YouTube (nocookie), Instagram, Google Drive, Vimeo iframes, plus direct `<video>` for mp4/webm/mov links | iframe src is built from a fixed host plus a regex-extracted id |

**Cloudflare Stream: not used.** Grep for `cloudflare`, `videodelivery`, `mux`, `bunny`, `r2.` finds nothing in code, config or migrations; the single mention is `CLAUDE.md:23` ("Stack: ... Cloudflare Stream ..."). How video actually works:
- Creator deliverables are **pasted https links**, not uploads: `deliverable.ts:26` (`contentSchema`, max 1000 chars) and `:47` (`isHttpUrl`); stored as `deliverables.content`. There is no video upload path, no transcoding, no storage for creator video.
- Admin/brand preview: `samplePreview` plays a direct `.mp4/.webm/.mov/.m4v` URL in a `<video>` (`components/admin/CreatorPreview.tsx:26`, `components/brand/BrandApprovals.tsx:179`, `BrandBriefParts.tsx:64`) or embeds YouTube/Instagram/Drive/Vimeo; any other host renders as a plain link.
- Landing page reels are static files committed in `public/media/reels/*.mp4,*.webm,*.webp`, produced by `scripts/compress-reels.mjs` (ffmpeg).
- The only files stored server side are agreement PDFs/photos and brief reference files (Supabase Storage, 10 MB, PDF/JPEG/PNG/WebP/HEIC).

---

## 2. SECURITY ANALYSIS

### 2.1 Service role usage and secret exposure

- The only constructor is `createAdminClient` (`lib/supabase/admin.ts:16-22`), first line `import 'server-only'` so a client import fails the build. 38 server modules plus 6 admin pages and 6 route handlers use it. Each caller was found behind an admin, creator, brand or cron/webhook check, or is a public action that only inserts after Zod and rate limit (application, brand signup, inquiry).
- Lists "never trust the browser": the data layer (`lib/data/brandCampaigns.ts:47`, `brandCreators.ts:136`, `videos.ts:14,97`) uses the service role and relies on callers passing the session's brand id. Verified all current callers do (`app/brand/(portal)/**` pass `brand.id`, `getFinalVideos` call sites checked). **Fragile pattern:** `getFinalVideos(scope = {})` with no `brandId` returns every brand's approved videos (`lib/data/videos.ts:14-19`); a future caller that forgets the scope leaks across tenants. Same for the other lib/data readers.
- `lib/supabase/server.ts` and `lib/email.ts` lack `import 'server-only'`; `email.ts` is guarded transitively through `lib/activity.ts` (server-only), `server.ts` through `next/headers`. Not a hole, but inconsistent.
- Env non-null assertions (`admin.ts:18-19`, `server.ts:15-16`, `probes.ts:96-97`) crash at first use rather than at boot if a variable is missing.
- Cookies: `bcm_admin_session` httpOnly, Secure in prod, SameSite Lax, 12 h (`session.ts:116-124`); `bcm_admin_code` SameSite Strict, 10 min (151-159); `bcn_role` httpOnly Lax 12 h; `bcn_ig_state`/`bcn_ig_claim` httpOnly Lax; `bcn_flash` deliberately readable (`flash.ts:176-182`, only toast words). Supabase cookies are set by `@supabase/ssr`; whether they are httpOnly is library default, Not verified in config.

### 2.2 Admin login (custom cookie, not Supabase)

- Accounts: two hard-coded built-in owners with scrypt hashes in env (`credentials.ts:13-22`), plus DB staff (`staff_accounts`) with scrypt `salt:hash` (`credentials.ts:44-58`, default cost N=16384, 64-byte key). Password compare uses `timingSafeEqual` (57).
- Session token: `base64url(JSON).base64url(HMAC-SHA256)` with `ADMIN_SESSION_SECRET` (`session.ts:43-48`); verification re-signs and compares with a constant-time loop (52-57, 60-70); `exp` required and checked (79-80); `purpose` field separates invite, login-code, role-hint, IG-state tokens so one kind cannot be used as another (95-96, 112, 139, 177). Secret has no minimum length check (`session.ts:19-20`).
- Per-request revalidation: role and `active` read from DB every request (`guard.ts:20`, `staff.ts:38-46`), so deactivation and role changes take effect immediately. Any DB error in the cutoff read counts as signed out (`sessionCutoff.ts:27`).
- Sign-out ends every session issued before now (`sessionCutoff.ts:11-30`, `admin-auth.ts:16`). Gap: an owner resetting a staff password (`resendStaffInvite` then `setStaffPassword`) does **not** record a cutoff, so a session stolen before the reset stays valid up to 12 h.
- 6-digit email code: `randomInt` (CSPRNG, `loginCode.ts:13`), HMAC bound to email + id (16-19), timing-safe check (22-28), 10 min, max 5 tries per code (`signIn.ts:92`), max 5 sends per 15 min per address (31). Code is requested only after the password is right (80-84). Switch `ADMIN_EMAIL_CODES=off` drops to password-only (loginCode.ts:33); health page reports it (data/health.ts imports `emailCodesEnabled`).
- Brute force: IP 12/15 min (`signIn.ts:71`), account+IP 15/h (76), plus the shared unified-login IP limit 10/10 min (`unified-auth.ts:39`). There is deliberately no per-account global lockout (comment 73-75), so a distributed guesser is limited only by the code factor. If the rate-limit store fails the limiter falls back to per-instance memory (`rate-limit.ts:103-108, 120-123`), which is bypassable across instances.
- Replay: the code token is stateless (a cookie). It is deleted on success (100), but a copied cookie plus code would still verify within 10 min. Needs the password too, so low.
- **Documented sign-in alert does not exist.** `signIn.ts:59` says "Emails every owner on each successful sign-in", `unified-auth.ts:33` says "sign-in alert", `.env.example` says admin sign-ins post to Slack. The only action after success is `recordStaffSignIn` (`signIn.ts:106`, writes `last_sign_in_at`). `teamUpdates.ts` has no sign-in update (exports listed at lines 19-82).
- Timing: unknown email takes the Supabase path, staff email takes scrypt; response time can tell staff addresses from others. Messages are identical (`messages.ts:3`).

### 2.3 Staff roles: enforced server side or only hidden?

Roles are `owner` and `team` (`roles.ts:6`). Server-side owner-only checks exist in exactly these places: `staff.ts` (add, resend, update), `health.ts` (3 actions), `campaign.ts:846` (dropCreator). Everything else under admin accepts either role, which matches the permission table (`roles.ts:12-21`) except where noted.

| Capability per roles.ts | Required | Actually enforced |
|---|---|---|
| Campaigns, briefs, creators, brands | owner+team | ADMIN everywhere. OK |
| Offers, fees, approving work | owner+team | ADMIN. OK |
| Send back invoices, record payments | owner+team | ADMIN (`campaign.ts:906, 932`), plus payments CSV export (any staff) |
| Lists | owner+team | ADMIN. OK |
| Creator PAN and bank details | owner | **Enforced by what the server loads**, not by an action: `getCreatorHistory(id, { includePayment: owner })` skips the query for team (`lib/data/creatorHistory.ts:174-177`, called with `owner` at `creators/[id]/page.tsx:29-31`); invoice PAN/bank decrypt only when `owner` (`payments/page.tsx:47,282`, `campaigns/[id]/page.tsx:37,375`) else `withoutPaymentDetails`. Server rendered, so not just hidden in the UI. No server action returns decrypted payout data to admin |
| Drop a creator | owner | OWNER check at `campaign.ts:846`. OK |
| System health | owner | page `notFound()` for team (`settings/health/page.tsx:48`) and actions use OWNER. OK |
| Add admins, change roles | owner | page redirect (`settings/team/page.tsx:14`) and OWNER in all three actions. OK |
| **Brand leads with budgets** (not in the roles table) | intended owners only: `getOwnerEmails` comment says "brand enquiries with budgets" (`staff.ts:65-67`) and the brand-inquiry action emails owners only | **Team can read /admin/leads including budget** (`leads/page.tsx:13` is `requireAdmin()`; budget rendered in `components/admin/LeadsList.tsx:103,125`) and change lead status (`leads.ts:17`) |

Owner safeguards: an owner cannot change their own access (`staff.ts:96`); built-in owners are not DB rows so they cannot be demoted. Nothing stops one owner removing every other owner but the built-in two (always owners), so lock-out is not possible. The Team page comment `TeamList.tsx:41` correctly states the effect of promoting.

### 2.4 IDOR review

- Creator actions: all scoped to the session's creator id (table 1a). The remaining reliance on RLS for "is this creator on this brief" is `submitDeliverable` when no deal row exists (`deliverable.ts:62`), `sendCreatorMessage` (RLS 0053, policy text not re-read), and `applyToOpportunity` (RLS 0025).
- Brand actions: explicit ownership in `video-comments.ts:39-42`, `brand-portal.ts:226, 238-243`, `/api/brief-references` (22-26). RLS-only (verified in migration text) for `respondToApproval`, `updateBriefAsBrand`, `sendBriefMessageAsBrand`. RLS policies for these three do not check brand status; the action does (`getActiveBrand`), but a turned-off brand with a still-valid JWT could hit PostgREST directly until the ban takes effect (≤ token life, `loginBlock.ts:5-9`).
- Admin actions: any staff may act on any id by design. Client-supplied `brandId`/`creatorId` that are redundant with `briefId` are trusted for emails and revalidation (brief.ts 326, 438; journey.ts all `brandId` params). Impact is a mis-addressed email at worst, by a trusted user.
- Route handlers: `/api/agreements` uses the session creator id, never the URL one, for non-admins (31-32). Not-found and not-allowed both return 404.
- `getBrandCreatorProfiles` limits a brand to creators linked to its own briefs (`brandCreators.ts:141-150`).

### 2.5 Input validation gaps

- No `.strict()` anywhere; unknown keys are dropped silently. Low.
- Unbounded arrays and strings: `contentStyles`, `languages`, `equipment` are `z.array(z.string())` with no element max or count max and are not checked against the allowed lists (`schemas/creator.ts:93-96, 110-111, 154-157`); `sampleLinks` URLs have no max length (`creator.ts:73`). Public application endpoint, so a bloated row is possible within the 11 MB body cap. Low.
- Non-Zod, unvalidated ids passed to PostgREST filters: `setLeadStatus` (status not checked at runtime), `inviteCreator`, `previewCreator`, `resendStaffInvite`, `updateStaffMember`, most journey actions. A malformed id gives a DB error and a generic message; no injection (supabase-js parameterises). Low.
- `adminSearch` strips `% , ( ) * \` before building an `.or()` string (`search.ts:17,33-41`); `.`, `:` are left, so a crafted term can add extra PostgREST conditions on the same columns for an admin-only call. Low.
- `deliverable.ts:80`: resubmission is an UPDATE of any existing slot row; state transitions are guarded in DB (`guard_deliverable_transition`), Not re-verified here.
- Money: integers only, 0-10,000,000 (`schemas/campaign.ts:12-23`, `campaign.ts:596-597, 792-796`, `opportunity.ts:41-45`). Good.
- Passwords: creators and brands min 8 chars, no complexity or breach check in app (`creator-settings.ts:18`, `brand-auth.ts:30`); Supabase-side policy Not verified. Staff min 12, max 200 (`staff.ts:106`). No "current password" prompt when changing a password (`creator-settings.ts:39`, `brand-settings.ts:27`).

### 2.6 Uploads

- Agreements: PDF for BCN, PDF/JPEG/PNG/WebP/HEIC for creators, 10 MB, content-type map plus magic-byte check (`agreements.ts:13-47`, `fileSniff.ts:124-141`). Brief references: same types, 10 MB, 5 per brief (`briefReferences.ts:82-104`). Buckets private with the same limits and MIME list at bucket level (0039:20-28, 0043:126-135). Served only through 60 s signed URLs after an ownership check.
- Gaps: the declared MIME is client-supplied and only the first 16 bytes are sniffed (a PDF with embedded script is allowed, served in an iframe from Supabase's origin with `frame-src` allowed, `next.config.mjs:27`); file name is stored but the storage path is generated (`agreements.ts:59`, `briefReferences.ts:107`) so no name-based traversal, except `uploadAgreement` builds the path from unvalidated `briefId`/`creatorId` strings supplied by an admin (`journey.ts:136-143`). `uploadSignedAgreement` has no cap on repeat uploads and never deletes the previous file (storage growth by a creator, 59-67). Upload cap is enforced after the 11 MB body is already received (`next.config.mjs:49`).

### 2.7 Webhooks

- Resend: correct Svix verification, replay window, timing-safe (see 1b). Endpoint stays closed (404) until the secret is set.
- Meta deauthorize/deletion: HMAC verified with app secret, algorithm field checked, id regex (`instagram.ts:233-248`, routes line 19/16). `signed_request` payload has no timestamp, so a captured request could be replayed, but the only effect is deleting that person's data, and a replay by someone without the app secret is impossible. OK.
- Cron: Bearer secret compared with `!==` (`cron/*/route.ts:17,13`), not timing-safe. Low.
- Instagram connect/callback are public GETs with no rate limit; each callback writes a `creator_instagram` row (claim flow, `callback.ts:78-83`) cleaned weekly by cron (21).

### 2.8 Public forms: rate limiting and spam

| Form | Limit | CAPTCHA | Other |
|---|---|---|---|
| Landing "start a campaign" (`brand-inquiry.ts`) | 5/10 min/IP (31) | none | honeypot field `nickname` (45); sends confirmation to the submitter's address and emails every owner |
| Creator apply (`application.ts`) | 5/10 min/IP (43) | none | creates an auth user and rows; sends emails |
| Brand sign-up (`brand-auth.ts`) | 5/h/IP (47) | none | creates auth user and brand (inactive) |
| Login (`unified-auth.ts`, `signIn.ts`) | 10/10 min IP; admin extra limits | none | no per-account limit for brand/creator logins (only Supabase's own, Not verified) |
| Forgot password (`auth.ts`) | 3/10 min IP, 3/h per email | none | |
| Email availability check (`email-check.ts`) | 20/10 min/IP | none | |
| Staff set-password (`staff.ts:113`) | 10/15 min/IP | none | |
| Client error report (`health.ts:24`) | 20/h/IP | none | writes system_events (owners see it) |

IP comes from the first `x-forwarded-for` entry (`rate-limit.ts:135-139`); safe on Vercel, which overwrites it, Not verified for any other host. Authenticated creator/brand actions (messages, applications, uploads, comments) have **no rate limit** and each posts to Slack and/or email, so a logged-in account can flood the team channel.

### 2.9 Open redirect, CSRF, enumeration

- Open redirect: `safeNext` rejects backslashes and control chars and re-resolves against a dummy origin (`safeRedirect.ts:12-25`); used in `/auth/callback:26`, login page, `unifiedSignIn` (`landingFor`, 25-28, additionally limited to the role's own portal). Middleware only redirects to internal paths. The one external redirect is `/api/agreements/...` to a creator-supplied https link (`route.ts:59`), reachable only by an authenticated admin or that creator. Low.
- CSRF: Next 15 server actions enforce Origin vs Host and `allowedOrigins` is not set (`next.config.mjs:47-50`), so cross-site POSTs are refused. Cookies are SameSite Lax or Strict. The only state-changing GET is `/auth/signout`, protected by the `sec-fetch-site` check (`signout/route.ts:20`) but that header is absent from some old clients (then a cross-site image tag could log a user out; harmless).
- Email enumeration: `emailHasAccount` openly answers yes/no (deliberate, `email-check.ts:16-19`); `submitApplication` and `brandSignUp` return a different message (`EMAIL_TAKEN_MESSAGE`, `ok:false`, `application.ts:64`, `brand-auth.ts:79`) although comments claim "the same reply" (`brand-auth.ts:60-61`, `application.ts:59-61`); forgot-password is uniform except it returns a distinct "couldn't send" error only when an eligible account exists (`auth.ts:77,83`) and does extra work (timing). Login messages are uniform.
- Password link: built from the hashed token pointing at our own `/auth/callback` (`passwordLink.ts:23-31`), origin from `siteOrigin()` (env or Vercel, never the request, `siteUrl.ts:11-19`; request Origin only on localhost). Token validity period is set in the Supabase dashboard (UI text claims one hour, `auth.ts:58`): Not verified.
- An applicant has a Supabase auth user from the moment they apply (`application.ts:67-71`, no password). They cannot get in because the portal gates by `creators.status` (`current.ts:75-77`, middleware) and `/reset-password` requires approved (`reset-password/page.tsx:34`). Whether Supabase's own public `/auth/v1/recover` and `/signup` endpoints are enabled for the anon key: Not verified (no `supabase/config.toml` in repo).

### 2.10 Logging and PII

- `lib/email.ts:53` writes every email to `email_log` with recipient and **subject**; admin sign-in emails have the code in the subject (`lib/emails/admin.ts:21`), so the 6-digit code is stored in the DB (and in console on rejection, `email.ts:76,81`, and in `system_events` details on failure, `email.ts:56-60`). See SV-02.
- Console logs include full recipient addresses and subjects (`email.ts:69,76,81`). In dev the code itself is printed (`signIn.ts:39`, non-production only).
- `instrumentation.ts:12-21` stores uncaught error message, first 6 stack lines, path and digest in system_events; messages from Supabase errors could contain row values. `reportClientError` stores browser stacks and user agent. Retention: `purge_old_logs` deletes email_log after 12 months, brief_events after 24 (0052:110-118); whether it is scheduled: Not verified.
- Slack receives names, brief titles, and verbatim creator/brand message text (`teamUpdates.ts`, `notifyTeam.ts:21-41`).
- Rate-limit keys contain raw emails (`auth.ts:73`, `signIn.ts:31,76`) in Upstash/Postgres (`rate_limit_hits` purged daily).

### 2.11 Payout, bank, PAN encryption

- Algorithm: AES-256-GCM, random 12-byte IV per value, tag stored, format `enc:v1:` + base64(iv|tag|ciphertext) (`payoutCrypto.ts:16, 29-36, 44-47`). Key: `PAYOUT_ENCRYPTION_KEY`, 32 bytes base64, one key for everything, no rotation scheme beyond the `v1` prefix, no AAD binding the value to the creator or column.
- **Silent plaintext fallback:** missing key returns the value unencrypted (`payoutCrypto.ts:20,31`), a wrong-length key logs and saves unencrypted (22-25). The DB constraint accepts either form (`0052:104-107`), so the database cannot catch it. Decrypt failure returns `''` (43, 48-50), so a lost key shows blank details rather than an error. The health page checks the key is present (`data/health.ts:203`); production state: Not verified.
- Same key and function also encrypt Instagram access tokens (`callback.ts:52`, `cron/instagram:34,48`), so one key compromise exposes both.
- Who can decrypt: any server code path calling `readablePayout`/`decryptPayoutValue`: creator themself (`lib/data/payout.ts:11`, RLS own row), the invoice builder for the creator (`offer.ts:183`, `creatorMoney.ts:124`), and owner-only admin views (see 2.3). Team role never loads it (`creatorHistory.ts:174-177`).
- Where shown: admin creator page shows full account, IFSC, PAN and UPI to owners (`creators/[id]/page.tsx:125-136`); invoice documents show PAN and bank to owners. Stored copies: `invoices.seller` JSON holds `pan_enc`, `bank`, `account_last4`, `ifsc`, phone, email (`offer.ts:202-213`); `pan_enc` is only encrypted when the key was set at the time. `ifsc`, `bank_name`, `account_holder_name`, `upi_id` are plaintext columns.
- Re-encryption script exists for old rows (`scripts/encrypt-payouts.mjs`, uses service key and `.env.local`).

### 2.12 Headers and CSP (`next.config.mjs`)

- Set on every route (59-70): CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`; `poweredByHeader: false` (46).
- CSP is enforced (not report-only): `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (+ `unsafe-eval` in dev; no nonce, so inline-script XSS protection is weak, `next.config.mjs:18` and rationale 6-10); `media-src 'self' blob: https:` (any https video); `frame-src` limited to Supabase, YouTube nocookie, Instagram, Drive, Docs, Vimeo, vercel.live; `connect-src` Supabase + websockets; `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`; no `img-src https:` (Instagram avatars are not rendered anywhere, so fine).
- **No HSTS header, no `upgrade-insecure-requests`, no COOP/CORP** in config. Vercel adds HSTS on its domains by default; for the custom domain: Not verified.
- `frame-src` includes `drive.google.com`/`docs.google.com` for admin previews of creator-supplied links; the iframe is built from a regex-extracted id, so the host is fixed.

### 2.13 Scripts, CI, hooks

- `.githooks/pre-commit` and the GitHub workflow run `scripts/check-secrets.mjs` (regexes for JWT, `sb_secret_`, Resend, Slack webhook, tokens, scrypt hash, private keys, env-style lines; blocks `.env*` except `.example`, `check-secrets.mjs:15-31, 45-47`). Pre-commit is switched on by `npm install`'s `prepare` (`package.json:6`); a clone that skips install has no hook, covered by CI. The check prints locations, never values.
- `scripts/test-accounts.mjs create` writes an **owner** admin row (and team, brand, creator) into whatever database `.env.local` points at (`test-accounts.mjs:104-109, 20-22`). If run against live and not followed by `remove`, a standing owner login exists. Whether it is currently present: Not verified.
- `scripts/db-move.mjs` is read-only against the old DB, refuses to restore into a non-empty target (header 14-16), writes real personal data to `scripts/db-move/out` (gitignored, line 233 warns to delete). `import-mastersheet.mjs` and `encrypt-payouts.mjs` use the service key from `.env.local` without confirming which database.
- `.claude/settings.json` is tracked; it contains only allow-listed local commands and a stale absolute path, no secrets.
- Dependencies (package.json): next ^15.5.29 (installed 15.5.29), react 19.2.0, @supabase/ssr 0.12.4, zod 4. `npm audit` was not run (needs network). No test files cover server actions; unit tests cover session, login code, safe redirect, Resend signature, payout crypto and a few helpers.

### 2.14 Database-level checks done as part of this review (supporting server findings)

- Every table created in migrations has an `enable row level security` statement (script over 63 migrations: none missing).
- RPCs called by the app with the service role are revoked from public/anon/authenticated: `accept_deal`, `accept_application`, `drop_creator`, `brief_slot_holders`, `rate_limit_hit`, `record_system_event`, `system_health_checks`, `purge_old_logs`, `has_live_invoice`, `is_dropped` (0046:118-119, 0047:70-71, 0060:151-152, 0062:386-387, 0063:43-44, 80-81, 310-311, 378-379).
- **Not revoked:** `campaign_blockers(uuid)` (0063:446-466) and `creator_can_invoice(uuid, uuid)` (0062:476-515) are `SECURITY DEFINER` with no revoke (grep: no `revoke ... on function` for either, no `alter default privileges` in the repo). Supabase grants execute to `anon`/`authenticated` by default, so anyone holding the anon key can call them through `/rest/v1/rpc/...` with a UUID and learn open-offer, unpaid-creator and unapproved-video counts, or whether a creator's payout and invoice prerequisites are complete. Needs a valid UUID. Live grants: Not verified.

---

## 3. FINDINGS

No Critical findings. Nothing is marked LIVE as an exposed key or an unauthenticated write hole. Items tagged `LIVE-IN-CODE` are behaviour that is in the current code path today.

### High

**SV-01 Payout, PAN and Instagram token encryption fail open to plaintext** (`LIVE-IN-CODE`; severity depends on prod env, Not verified)
- Location: `lib/payoutCrypto.ts:19-26, 31`; DB accepts plaintext `supabase/migrations/0052:104-107`; used by `payout.ts:33,35`, `offer.ts:205`, `instagram/callback:52`, `cron/instagram:48`.
- Impact: if `PAYOUT_ENCRYPTION_KEY` is unset, mistyped (not 32 bytes) or later rotated wrongly, new bank accounts, PANs, invoice `pan_enc` values and Instagram tokens are stored readable, with only a console line; decrypt of existing values silently returns an empty string.
- Fix: in production throw when the key is missing or invalid, on save and on read; add a startup check; tighten the DB constraint to `enc:v1:` only once the backfill script has run; use a separate key for Instagram tokens; add a key id to the prefix for rotation.

**SV-02 Admin sign-in code is stored in the email log and failure logs** (`LIVE-IN-CODE`)
- Location: subject `lib/emails/admin.ts:21`; sent via `lib/email.ts:42-63` which calls `logEmail` (`lib/activity.ts` insert of `subject`, ~line 58-62) and on failure writes the subject to `system_events` (`email.ts:56-60`) and the console (76, 81). Contradicts "Nothing is stored" (`loginCode.ts:6-9`).
- Impact: anyone able to read `email_log`, `system_events` or Vercel logs within 10 minutes of a sign-in can read a valid second factor. Needs the password as well, so it weakens, not removes, the 2FA. Rows persist 12 months.
- Fix: send the code email with a fixed subject ("Your BCN admin sign-in code") and keep the code only in the body; skip `logEmail` for this email (add an `options.noLog`), and never log subjects for it.

### Medium

**SV-03 Public forms have no CAPTCHA; BCN-branded mail can be sent to any address**
- Location: `brand-inquiry.ts:77-78` (confirmation to the submitted address), `application.ts:63`, `brand-auth.ts:73-75` ("already registered" mails to a typed address), `email-check.ts`.
- Impact: 5 per 10 min per IP (more with many IPs) for spam/phishing relay from the BCN domain, owner-inbox flooding, auth user creation, reputation damage for Resend. Honeypot only on the inquiry form.
- Fix: Turnstile/hCaptcha on the three forms; cap emails per recipient per day (not only per IP); do not send the inquiry confirmation to unverified addresses or rate-limit by recipient.

**SV-04 Two SECURITY DEFINER functions callable by anon**
- Location: `0063_slots_and_drops.sql:446`, `0062_rules_dates_and_statics.sql:476`; called by `lib/data/campaigns.ts`, `creatorMoney.ts`, `campaign.ts:210`.
- Impact: unauthenticated data oracle on campaign finance state and a creator's payout completeness, given a UUID. Low exploitability, real principle violation.
- Fix: `revoke all ... from public, anon, authenticated; grant execute ... to service_role;` (the app only calls them with the service role). Check `pg_proc` grants live.

**SV-05 No sign-in alert, despite code comments and .env.example saying there is one**
- Location: `signIn.ts:59`, `unified-auth.ts:33`, `.env.example` (Slack text); implementation absent (`signIn.ts:103-108`).
- Impact: a successful admin login (including by a stolen password + mailbox) is not announced to anyone.
- Fix: implement an owner email/Slack update on each successful admin sign-in, with IP and user agent, or correct the comments.

**SV-06 Admin sessions survive owner-initiated password reset and are not bound to a device**
- Location: `staff.ts:112-137` (no `recordAdminSignOut`/cutoff), `session.ts:84-88` (12 h bearer cookie).
- Fix: record a cutoff when a password is set via invite link; consider shortening to 4-8 h for owners, and re-authenticate for add-owner / drop-creator.

**SV-07 Leads (with budgets) visible to team role**
- Location: `app/admin/(portal)/leads/page.tsx:13`, `components/admin/LeadsList.tsx:103,125`, `leads.ts:17`; contrast `admin/staff.ts:65-67` and `brand-inquiry.ts:20-23` which treat budgets as owner-only.
- Fix: decide (section 4), then gate page and `setLeadStatus` with the owner check or strip budget for team; add the row to `roles.ts`.

**SV-08 Test-account script can create an owner admin on the live database**
- Location: `scripts/test-accounts.mjs:104-109, 20-22`.
- Fix: refuse to run when the URL is the production project unless `--i-know`; confirm none of `[TEST] Owner` / `[TEST] Team` rows remain (`staff_accounts.invited_by = 'scripts/test-accounts.mjs'`).

**SV-09 Rate limiting fails open and does not cover logged-in actions**
- Location: `rate-limit.ts:103-108, 120-123` (store failure becomes per-instance memory); no limits on creator/brand actions (message, apply, upload, comment) that each notify Slack/email.
- Fix: fail closed for login paths, add a generic per-user limit (e.g. 30 writes/min) in the auth helpers.

**SV-10 CSP allows inline scripts and any https media; no HSTS in config**
- Location: `next.config.mjs:18, 23, 59-70`.
- Fix: nonce-based CSP (accept dynamic rendering cost or use hashes for the one theme boot script, `components/home/theme.ts:11`); add `Strict-Transport-Security: max-age=63072000; includeSubDomains` once the domain is final; narrow `media-src` if possible.

### Low

- **SV-11** Password change without current password or re-auth; creators/brands min 8, no breach check (`creator-settings.ts:39`, `brand-settings.ts:27`, `brand-auth.ts:133`). Other sessions not revoked on change (Supabase default, Not verified).
- **SV-12** Cron secret compared with `!==` (`cron/instagram/route.ts:17`, `cron/offers/route.ts:13`); use `timingSafeEqual`.
- **SV-13** `/auth/signout` is a state-changing GET (`signout/route.ts:16`); drop to POST or require a token; header check misses clients that omit `sec-fetch-site`.
- **SV-14** Unbounded array and string inputs on the public application (`schemas/creator.ts:73, 93-96`) and not checked against option lists.
- **SV-15** `getFinalVideos` and other lib/data readers fail open when scope is omitted (`videos.ts:14-19`); make `brandId`/`creatorId` or an explicit `all:true` mandatory.
- **SV-16** `uploadAgreement` builds storage path from unvalidated FormData ids (`journey.ts:136-143`, `agreements.ts:59`); add `z.string().uuid()`.
- **SV-17** Creator-supplied agreement link is redirected to without warning (`/api/agreements`, route 59); open in a new tab with an interstitial or only render, never redirect.
- **SV-18** `brief-references` route has no brand status check (`route.ts:22-26`); use `getActiveBrand`.
- **SV-19** Stale and misleading comments about enumeration: `brand-auth.ts:60-61`, `application.ts:59-61` ("same reply"), `brand-settings.ts:15-16` ("password admin originally set"). Misleading comments hide real behaviour.
- **SV-20** `reportClientError` is public and lets anyone fill the owners' health page with 20 junk rows/hour/IP (`health.ts:21-31`).
- **SV-21** Timing differences reveal which emails are staff (`unified-auth.ts:55` then scrypt) and which have approved accounts (`auth.ts:62-85`).
- **SV-22** Local sign-in code printed to terminal in dev (`signIn.ts:37-41`); guard is `NODE_ENV !== 'production'`, so a mis-set NODE_ENV on a server leaks codes to logs.
- **SV-23** Brand/creator RLS write policies do not check account status; a banned account with a valid JWT can write directly until it expires (`loginBlock.ts:5-9`).
- **SV-24** `ADMIN_SESSION_SECRET` has no length or entropy check (`session.ts:19-20`); built-in admin emails are committed in code (`credentials.ts:14-21`, not secret).
- **SV-25** Non-atomic multi-step writes can leave partial state: `updateCreatorProfile` category replace (`admin-creator.ts:70-78`), `sendOffers` (`campaign.ts:401-445`), `suggestFee` rollback (`offer.ts:143-147`), `uploadSignedAgreement` (file stored before row, 59-67), `profile.ts` add-then-remove.
- **SV-26** Dependabot covers npm only, not `github-actions` (`.github/dependabot.yml`); GitHub Actions pinned by tag (`actions/checkout@v4`).

---

## 4. Decisions needing the owner

1. **Make encryption mandatory?** Options: (a) keep fallback and rely on the health warning; (b) fail closed in production; (c) fail closed plus key-id and separate Instagram key. Recommend (c). Also confirm in Vercel that `PAYOUT_ENCRYPTION_KEY` is set and that `scripts/encrypt-payouts.mjs` has been run.
2. **Should the admin code stay out of any log?** Recommend yes (SV-02): neutral subject, no logging of that email.
3. **CAPTCHA on public forms.** Options: Cloudflare Turnstile (free, fits the stated Cloudflare stack), hCaptcha, or none with stricter per-recipient limits. Recommend Turnstile on inquiry, apply, brand sign-up.
4. **Email-exists disclosure.** Today `emailHasAccount` answers openly, by design. Options: keep (better UX) or make all three forms return the same reply. Recommend keep for UX but cap per IP to 20/10 min as now and add a per-day cap.
5. **Leads and budgets: visible to team or owners only?** Code and comments disagree. Recommend owners only for budget, team sees the rest.
6. **Admin sign-in alert.** Email owners, Slack, or both? Recommend Slack for every admin login plus an email to owners for logins from a new IP.
7. **Session policy for admin.** 12 h now. Options: keep, 8 h, or require code re-entry for owner-only actions. Recommend 8 h and cutoff on password reset.
8. **Cloudflare Stream.** The stack line in `CLAUDE.md:23` is not true of the code. Options: (a) remove it from the doc; (b) adopt Stream for creator uploads (a real build: direct upload tokens, webhook with signature verification, signed playback). Videos are links today, which avoids storing creator footage and its cost. Recommend (a) unless the brief is to host video.
9. **Move the two built-in admin accounts into the database** (email in code, hash in env, `credentials.ts:13-22`) or leave. Recommend leave until a third owner is needed; document the rotation steps.
10. **Production configuration to confirm** (Not verified from the repo): Supabase "Allow new users to sign up" and public recover endpoint settings, password policy, recovery link lifetime, JWT expiry, whether `purge_old_logs` is scheduled, Upstash set, HSTS on the live domain, whether `[TEST]` staff rows exist.

---

## 5. Code-quality notes for this layer

**Size (> 400 lines, server layer):** `app/actions/campaign.ts` 970; `lib/data/brief.ts` 700; `app/actions/brief.ts` 623; `lib/data/campaigns.ts` 550; `scripts/db-move.mjs` 414; `lib/database.types.ts` 1424 (generated). Next below: `lib/data/inbox.ts` 377, `app/actions/journey.ts` 399, `lib/health/journeys.ts` 339. `campaign.ts` mixes campaign lifecycle, offers, applications, drops, invoices and payments and should be split by domain.

**Duplication and inconsistency**
- The admin guard (`const session = await getAdminSession(); if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };`) is repeated ~75 times; a `withAdmin`/`withCreator`/`withBrand` wrapper would remove the chance of forgetting one and give one place for rate limits and role checks.
- Roughly 20 near-identical `{ ok: boolean; message: string }` result interfaces across action files plus the shared `ActionResult` imported from `auth.ts` (an odd home); standardise on one type in `lib/`.
- Two `setBrandPassword` actions with different guards (`brand-auth.ts:125`, no status check; `brand-settings.ts:20`), two `passwordSchema` constants, and three password setters with copy-pasted Supabase error mapping.
- `isMissingSchema` and `NEEDS_00xx` fallbacks appear 103 times in 38 files (`schemaGuard.ts:9-11`). Migrations up to 0063 are applied per the go-live notes in code; these branches are dead weight that also hide real errors (a genuine 42703 bug reads as "apply migration 00xx").
- Many `createAdminClient()` instances per action (e.g. `deliverable.ts:51,59,60,103,116`); helper `currentBrand(_supabase?)` has an unused parameter (`brand-portal.ts:91`); `revalidateBrief` is defined separately in `approvals.ts:21` and `journey.ts:59`.
- Client-supplied `brandId` passed alongside `briefId` in ~25 admin actions solely for `revalidatePath` and emails; derive it server side.
- Mixed validation: some actions use Zod end to end, others hand-check (`approvals.ts:42-45`, `journey.ts:269-270`, `leads.ts:16`). No `.strict()`.
- Timeline and email logging via `inBackground` (`background.ts:195-205`) means failures are only a `console.error`; fine for logs, but critical rows like `brief_events` are then best-effort.

**Types and suppressions:** one `any` in `lib/data/schemaGuard.ts:16`; `type Row = Record<string, any>` with eslint-disable in `lib/health/integrity.ts:16`; six `as unknown as` casts (`lib/data/brief.ts:442,604,685`, `lib/data/campaigns.ts:250,476`, `integrity.ts:24`); no `@ts-ignore` or `@ts-expect-error` in app, lib, middleware or instrumentation.

**Swallowed errors:** 32 empty or fallback `catch` blocks in app/lib/middleware, notably `rate-limit.ts:103,122` (fail-open), `health/events.ts:42`, `staff.ts:33` (any DB error means "no such staff"), `sessionCutoff.ts:15`, `.catch(() => undefined)` on `recordStaffSignIn` (`signIn.ts:106`) and Supabase signOut (`signout/route.ts:26`), `instagram.ts:37-45` (returns null for every failure). Reasonable for resilience but they remove the signal when something is actually wrong; at minimum record to system_events.

**Stale or contradictory comments (documentation drift in code):** sign-in alert (SV-05); "same reply" for taken emails (SV-19); `lib/admin/credentials.ts:3-11` says two people only (staff table also exists); `rate-limit.ts:104-108` says in-memory is a last resort while the DB path is described elsewhere as primary; `.env.example` mention of Slack for admin sign-ins.

**Positive patterns worth keeping:** one `server-only` service client; HMAC token with purpose separation; DB triggers as second line of defence (`guard_*`); RPC grants revoked; `safeNext`; `isHttpUrl` on all user links; HTML escaping in every email template (`lib/emails/escape.ts`, all interpolations of user text go through `escapeHtml`; verified in `brand-inquiry.ts`, `admin.ts`, `creator.ts`); CSV formula neutralising (`payments/export/route.ts:21-23`); health probe that checks anon cannot read private tables (`lib/health/probes.ts:90-99`).
