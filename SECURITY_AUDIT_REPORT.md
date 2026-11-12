# Security Audit Report — blackcoffee network UGC marketplace

**Target:** codebase at this repository (Next.js 14.2.35 App Router + Supabase) and the live deployment `https://ugc-marketplace-94nx.vercel.app`
**Date:** 3 November 2026
**Auditor role:** application security review (white-box), non-destructive
**Scope:** all routes, server actions, API route handlers, middleware, all 43 Supabase migrations (schema, RLS, triggers, storage), email templates, client components, configuration, dependencies, git history, live HTTP headers.

## How this audit was done

| Method | What it covered |
|---|---|
| Code review | Every server action in `app/actions/*` (67 exported actions), the 3 route handlers, `middleware.ts`, `lib/admin/*`, `lib/supabase/*`, all `lib/data/*` loaders, all components that render user-supplied URLs or HTML. |
| **Database replica** | All 43 migrations replayed, in order, onto a throwaway local PostgreSQL 16 set up like Supabase (`anon`, `authenticated`, `service_role` roles, `auth.uid()`, default grants). Every RLS policy and trigger was then **exercised as real roles** (anonymous, a stranger with a login, a brand, a creator). The replica was deleted afterwards. |
| Live, read-only | HTTP security headers on `/`, `/admin/login`, `/creator/login`; unauthenticated requests to admin pages and file-download routes; the public Supabase auth-settings endpoint; anonymous (public anon key) `GET` against every table on the live Supabase REST API. **No writes, no payloads, no scanning.** |
| Secrets | Git history (all branches) searched for secret-shaped strings and secret files; local production/dev browser bundle searched for the service-role key and admin session secret (match counts only, values never printed). |
| Dependencies | `npm audit` (production and full). No packages changed. |

**Could not be checked (needs dashboard access):** Supabase Auth settings beyond the public endpoint (redirect-URL allowlist, JWT expiry, MFA, email templates, password policy), Supabase network restrictions, Vercel project settings (environment variable scoping, deployment protection, preview access), Resend domain settings. Live **write**-path behaviour was proven on the replica, not on production, by design. Whether migration **0043** is applied on production is unknown.

**Out of scope because it does not exist in the code:** Instagram OAuth (there is no OAuth integration at all; social handles and follower counts are typed in by creators), payment processing (no payment gateway, no webhooks; "paid" is an admin flag).

---

## A. Executive summary

The platform has a **solid foundation**:
- Row Level Security is enabled on **all 26** public tables.
- Both storage buckets are private and reachable only through server code that checks ownership.
- Every one of the 67 server actions performs its own authentication check rather than trusting the UI.
- No secrets are in git history or the browser bundle.
- HSTS is set, and admin pages and file downloads refuse unauthenticated requests.

However, it is **not production-ready yet**. One **Critical** flaw lets anyone with a login (and anyone can get one, through open brand sign-up or Supabase's public sign-up) **make themselves an approved creator** and skip BCN's review entirely. The confirmed chain:

1. Sign up as a brand at `/brand/signup` (or call Supabase `signUp` with the public key).
2. Insert their own row into `creators` with `status = 'approved'` directly through the Supabase API.
3. Record agreement acceptance.
4. Apply to briefs.

A **High** issue lets **anyone without logging in** read every open brief's full database row through the public anon key. That includes the brand's contact email (for brand-submitted briefs), the brand's budget and price, and the internal owner field. This was confirmed live.

| Severity | Count |
|---|---|
| Critical | 1 |
| High | 4 |
| Medium | 10 |
| Low | 8 |
| Informational | 7 |
| **Total** | **30** |

**Overall security score: 45 / 100** (60 before the Critical cap; see section G). Fixing the "Fix immediately" list in section F should bring it to roughly 75.

---

## B. Vulnerability table

Status key: **Confirmed** = reproduced (on the DB replica, live read-only, or deterministic from code); **Suspected** = depends on a setting or browser behaviour not verifiable here.

### Critical

#### C-1 — Any signed-in user can create themselves as an *approved* creator (review bypass)
- **Severity:** Critical
- **Location:** `supabase/migrations/0001_init.sql:129` (policy `creator creates own row`); guard only on update at `0001_init.sql:150` / `:173`
- **What:** The INSERT policy on `creators` checks only `auth_user_id = auth.uid()`. Nothing restricts `status`, `reviewed_at`, `reviewed_by`, `password_set_at` or `rate_band` on insert; the protecting trigger `guard_creator_review_fields` runs **BEFORE UPDATE** only. The app itself never uses this policy (applications insert through the service role in `app/actions/application.ts`).
- **Exploit:**
  1. Create a login. Either sign up at `/brand/signup` with your own email (the account is active immediately), or call Supabase `auth.signUp` with the public anon key; live settings show `disable_signup: false`.
  2. `POST /rest/v1/creators` with `{auth_user_id: <self>, status: 'approved', password_set_at: now, …}`.
  3. `POST /rest/v1/creator_agreement_acceptances`.
  4. Log in at `/creator/login` and use Find work, apply to briefs, receive campaign emails.

  A **brand account can do this too** and become a creator under its own login.
- **Impact:** Complete bypass of BCN's creator vetting, the core trust promise to brands. Fake or unvetted creators can apply to briefs and see BCN's creator pay. If shortlisted, they receive brand products and payments. A competitor can scrape all open briefs.
- **Fix:**
  - Drop the policy: `drop policy "creator creates own row" on creators;`. The app doesn't need it.
  - Defence in depth: add a `BEFORE INSERT` trigger on `creators` that forces `status = 'applied'`, `reviewed_at/by = null` and `password_set_at = null` unless `auth.role() = 'service_role'`.
  - In Supabase → Authentication → Sign In / Providers, **disable public sign-ups**. All accounts are created server-side with the service role, so nothing breaks.
- **Status:** **Confirmed.** Reproduced on the migration replica as a stranger and as a brand; public sign-up confirmed enabled on live.

### High

#### H-1 — Anonymous visitors can read every open brief's full row, including brand contact email and budget
- **Severity:** High
- **Location:** `supabase/migrations/0032_brief_target_categories.sql:46` (policy `creator reads open briefs`, no role restriction); `app/actions/brand-portal.ts:154` stores the brand's contact email in `briefs.created_by`
- **What:** The policy has no `TO authenticated` clause and no check that the caller is an approved creator, so it also applies to the `anon` role. It exposes **every column** of open briefs. These columns include:
  - `created_by`: the brand's login email for brand-submitted briefs
  - `max_budget` and `estimated_pay`: the brand's price, which the product intends to keep from creators
  - `owner_email`: an internal admin address
  - `brand_id`, product details and reference links
- **Exploit:** `GET https://<project>.supabase.co/rest/v1/briefs?select=*` with the public anon key (it's in the JS bundle). **Live:** returned 6 rows to an unauthenticated request. Signed-in creators get the same columns.
- **Impact:**
  - Brands' private commercial terms and contact emails are public, which hurts privacy and confidentiality.
  - Creators and competitors can contact brands directly, cutting out BCN.
  - BCN's margin becomes visible (brand price vs creator pay).
- **Fix:** Replace the direct policy with a narrow, authenticated read path:
  - Recreate it `TO authenticated` and require `exists (select 1 from creators c where c.auth_user_id = auth.uid() and c.status = 'approved')`.
  - Stop exposing private columns. Either serve Find work from a view or RPC that returns only safe columns (title, message, deliverables, format, platform, deadline, brand name), or `revoke select (created_by, max_budget, estimated_pay, owner_email, reference_links, product_details) on briefs from anon, authenticated` and read those through the service role after an ownership check.
  - Stop storing the brand's email in `created_by`; store `'brand'` or the brand id.
- **Status:** **Confirmed live** (read-only).

#### H-2 — Stored `javascript:` links in brief references are rendered as clickable links in the admin brief page
- **Severity:** High
- **Location:** `lib/schemas/brief.ts:75–76` (`z.string().url()` accepts any scheme); `components/admin/BriefForm.tsx:330` and `components/brand/BrandShortlist.tsx:393` (`<a href={link}>`)
- **What:** Zod's `url()` accepts `javascript:alert(document.domain)` and `data:text/html,…` (verified). The brand can also write `reference_links` straight through the Supabase API while a brief is draft or pending, which skips the schema entirely, and no database CHECK limits the URL scheme. React 18 renders `javascript:` hrefs (with only a console warning).
- **Exploit:** A brand saves a reference link `javascript:fetch('/admin/…')…`. When an admin clicks it on the brief page, script may run in the admin site's origin. It could read admin pages (creator PII, payouts screens, leads) or call admin server actions, since those are same-origin POSTs. `target="_blank"` with `noopener` makes execution browser-dependent, so the impact is suspected, not demonstrated.
- **Impact:** Admin account actions performed by an attacker, and an exfiltration path for all platform data.
- **Fix:**
  - Allow only `https?:` in the schema: `.refine(u => /^https?:\/\//i.test(u))`.
  - Add a DB constraint: `check (reference_links <@ … )`, or a trigger rejecting any element not matching `^https?://`.
  - Render all user-supplied URLs through a `safeHref()` helper that returns `#` for non-http(s).
  - Move the CSP from report-only to enforced (see M-7).
- **Status:** **Confirmed** that unsafe URLs are accepted and rendered; **Suspected** that they execute, since that depends on the browser.

#### H-3 — Admin access is password-only, with public usernames and weak brute-force protection
- **Severity:** High
- **Location:** `lib/admin/credentials.ts:11` (admin emails hardcoded); `app/actions/unified-auth.ts:44`; `lib/rate-limit.ts:96` (falls back to per-instance memory when Upstash isn't configured; **Upstash env vars are not set**)
- **What:**
  - Admin is the most powerful role (service-role access to everything). It's protected by a single password.
  - The two admin login emails are in the public repo and code.
  - There's no MFA.
  - The 5-per-15-minutes limit is kept in memory per serverless instance, so on Vercel it resets across cold starts and instances.
- **Exploit:** Distributed password guessing or credential stuffing against two known usernames.
- **Impact:** Full platform takeover: all creator PII, payout records, brand data, every action.
- **Fix:**
  - Add TOTP MFA for admins, or move admins onto Supabase Auth with MFA required.
  - Configure Upstash so rate limits are global, and add a per-account lockout as well as per-IP.
  - Use long random admin passwords.
  - Alert (email) on every admin login.
  - Optionally restrict `/admin` by IP or Vercel deployment protection.
- **Status:** **Confirmed** from code and env (Upstash unset).

#### H-4 — Next.js 14.2.35 has unpatched advisories, including high-severity Server Actions / RSC denial of service
- **Severity:** High
- **Location:** `package.json` (`next@^14.2.35`); `npm audit`: next (critical), zod (high), source-map-js (high)
- **What:** `npm audit` lists 24 advisories for the installed Next.js line. The fix is only in a newer major version (15.5.28+ / 16.x). Relevant to this app (App Router + Server Actions):
  - GHSA-m99w-x7hq-7vfj / GHSA-p3m5-59mp-jv5r: DoS via Server Actions
  - GHSA-q4gf-8mx6-v5v3 / GHSA-8h8q-6873-q5fj / GHSA-h25m-26qc-wcjf: RSC DoS
  - GHSA-955p-x3mx-jcvp: Server Function endpoint disclosure
  - RSC cache-poisoning advisories

  The critical image-optimizer RCEs **don't apply** (the app doesn't use `next/image`, and Vercel runs image optimization itself). `zod@4.4.3`: GHSA-mrhx-c7xc-m3w5, memory exhaustion on oversized collections; fixed in 4.6.6.
- **Impact:** Availability (an attacker can take the site down), cache poisoning.
- **Fix:**
  - Plan an upgrade to a patched Next.js major and test it.
  - Bump `zod` to ≥ 4.6.6 (same major).
  - Dev-only issues (vitest, vite, esbuild) don't ship to production; update when convenient.
- **Status:** **Confirmed** (`npm audit`).

### Medium

#### M-1 — Creators can change admin-controlled fields on their own record
- **Location:** `supabase/migrations/0001_init.sql:136` (policy `creator updates own row`) with the guard at `:150` covering only `status`, `reviewed_at`, `reviewed_by`, `auth_user_id`
- **What:** A creator can set their own `rate_band` (which BCN sets at review), `email` (where all BCN notifications go), `password_set_at`, `full_name`, `phone`, `category_id` and other columns directly through the API.
- **Exploit:** `PATCH /rest/v1/creators?id=eq.<self>` `{rate_band: '20k_plus'}`. Confirmed on the replica.
- **Impact:** Pricing manipulation, misdirected payment and agreement emails, misleading profile data in admin.
- **Fix:** Turn the guard into an allow-list. A creator may change only `bio`, `category_id`, `content_styles`, `languages`, `city`, `phone` and similar profile fields; anything else is rejected unless the service role makes the change.
- **Status:** Confirmed (replica).

#### M-2 — Brands can read BCN's internal creator rate and admin notes for their shortlist
- **Location:** `supabase/migrations/0014_brief_sharing_and_creator_journey.sql:34` (policy `brand reads own brief shortlists`, all columns); `lib/data/brief.ts:323` selects `commercial_rate, commercial_notes, …` under the brand's session
- **What:** For shared briefs, the brand can select the entire `brief_creators` row. That includes `commercial_rate` (what BCN pays the creator), `commercial_notes` (admin-internal notes), MOU links and signed-copy paths. The UI hides these fields, but the API doesn't.
- **Impact:** BCN's margin and internal notes are exposed to clients.
- **Fix:** Give brands a view or RPC with only `creator_id, decision, decided_at, completed_at` and progress flags, or revoke the sensitive columns from `authenticated` and read them only through the service role for admins.
- **Status:** Confirmed from code. The live brand portal reads these columns with the brand session today. A replica reproduction was not completed.

#### M-3 — Archived brands and deactivated creators keep database access with their existing session
- **Location:**
  - The RLS policies on `briefs`, `brief_messages`, `brief_approvals` and others never check `brands.status`.
  - `app/actions/brand-settings.ts:57` and `app/actions/creator-settings.ts:59` only flip a status.
  - The sign-in check is done in app code.
- **What:** Archiving a brand ("login is blocked") only stops the app's sign-in form. An existing session, and refresh tokens, keep working against the Supabase API. An inactive brand can still read its briefs, post messages and respond to approvals. Confirmed on the replica.
- **Fix:**
  - Add `and b.status = 'active'` to every brand policy, through a helper `is_active_brand(uid)`.
  - On archive or deactivate, also call `auth.admin.signOut(userId, 'global')` or ban the user (`auth.admin.updateUserById(id, { ban_duration })`).
- **Status:** Confirmed (replica).

#### M-4 — Rate limiting is not effective on Vercel
- **Location:** `lib/rate-limit.ts:96`; used by sign-in, sign-up, password reset, applications and the contact form
- **What:** Without Upstash, limits are per serverless instance and reset on cold starts.
- **Impact:**
  - Brute force (with H-3).
  - Mass fake creator applications and brand sign-ups, which create real auth users.
  - Email bombing of arbitrary addresses through application and welcome emails.
  - Spam leads.
- **Fix:** Set `UPSTASH_REDIS_REST_URL`/`TOKEN` in Vercel. Optionally add Vercel WAF rate rules, and a CAPTCHA (Turnstile) on public forms.
- **Status:** Confirmed (env).

#### M-5 — Open redirect after sign-in via backslash (`/\evil.com`)
- **Location:** `app/auth/callback/route.ts:29` (`safeNext`)
- **What:** The guard blocks `//evil.com` but not `/\evil.com`. URL parsing turns it into `https://evil.com/` (verified). Exploitation needs a valid one-time token in the same request. An attacker can supply one for **their own** account (login CSRF), so a victim clicking the link is logged into the attacker's account and then sent off-site.
- **Fix:** Accept only paths matching `^/(?!/|\\)[\w\-/?=&.%]*$`, or resolve with `new URL(next, origin)` and require `url.origin === origin`.
- **Status:** Confirmed from code. Live probe without a token correctly went to login.

#### M-6 — Sign-up creates confirmed accounts for email addresses nobody has verified
- **Location:** `app/actions/application.ts:50`, `app/actions/brand-auth.ts:111` (`email_confirm: true`)
- **What:** Anyone can submit a creator application or brand sign-up using **someone else's email**. The account is marked confirmed, and welcome or "application received" emails go to the victim.
- **Impact:**
  - Account squatting: the real owner sees "already applied" or "already exists".
  - Brand impersonation: anyone can register "Nike" with any email and send briefs.
  - Email harassment.
- **Fix:** Don't mark the email confirmed. Send a verification link and only create the brand or creator record (or make it active) after the click. Have admin review new brand accounts, as Leads already does.
- **Status:** Confirmed from code.

#### M-7 — Content Security Policy is report-only
- **Location:** `next.config.mjs:55` (`Content-Security-Policy-Report-Only`), with only `frame-ancestors` enforced on the portals (`:62`)
- **What:** There's no enforced script or object policy, so any XSS (see H-2) runs unrestricted. The policy has no `report-uri`, so the report-only mode collects nothing either.
- **Fix:** Add a `report-uri` or `report-to` endpoint and collect for a week, then enforce. Use nonces for the inline theme script (`components/home/LandingRoot.tsx:28`).
- **Status:** Confirmed live.

#### M-8 — HTML injection in admin notification emails
- **Location:** `lib/emails/brief.ts:38–40` (`adminBriefSubmittedNotifyEmail` inserts `brandName`, `title` and `message` unescaped). Creator and brand names are also unescaped in `wrap()` in `lib/emails/creator.ts`, `lib/emails/brand.ts` and `lib/emails/brief.ts`.
- **What:** A brand can put arbitrary HTML (links, fake buttons, images) into emails sent to the BCN team.
- **Impact:** Convincing phishing inside trusted internal email.
- **Fix:** Escape every interpolated value with the existing `escapeHtml`. The brand-inquiry templates already do this correctly.
- **Status:** Confirmed from code.

#### M-9 — Follower counts and social handles are self-reported; no Instagram verification
- **Location:** `app/actions/application.ts:117`, `app/actions/profile.ts:50`; there's no OAuth anywhere
- **What:** Creators type their handle and follower count, and can change them at any time. Nothing verifies they own the handle. The admin and brand previews show these numbers as fact.
- **Impact:** Impersonation of real creators, inflated reach, and brands and BCN deciding on false numbers.
- **Fix:** Mark these values "self-reported" in admin and brand views, freeze them after approval (admin-edit only), and add Instagram OAuth (Instagram API with Instagram Login) to verify ownership and read follower counts. If OAuth is added: use the `state` parameter tied to the session, an exact `redirect_uri`, and store tokens server-side only (encrypted).
- **Status:** Confirmed from code.

#### M-10 — Open brand sign-up activates accounts immediately
- **Location:** `app/actions/brand-auth.ts` (`status: 'active'` on insert)
- **What:** Combined with M-6 and C-1, anyone gets an authenticated session instantly. There's no business verification, so brand names can be impersonated.
- **Fix:** Create brand accounts as `pending` until BCN approves (reuse Leads), or verify a company domain email.
- **Status:** Confirmed.

### Low

| ID | Finding | Location | Status |
|---|---|---|---|
| L-1 | Password-reset and brand welcome links are built from the request's `Origin` header. Next's Server Action origin check limits abuse, but if the Supabase redirect allowlist allows wildcards, a crafted origin could point a reset token elsewhere. **Fix:** use a fixed `SITE_URL` env var and keep the Supabase redirect allowlist exact. | `app/actions/auth.ts:79`, `app/actions/brand-auth.ts:135` | Suspected (depends on dashboard allowlist) |
| L-2 | Admin sessions are stateless HMAC tokens valid for 12h with no server-side revocation. Logout only deletes the cookie, a stolen token stays valid, and the email isn't re-checked against the admin list. **Fix:** add a session id stored server-side (or a short TTL plus refresh), and re-check `isAllowedAdminEmail` on verify. | `lib/admin/session.ts:9`, `:54` | Confirmed |
| L-3 | Account enumeration: sign-up and application return "already exists / already applied". **Fix:** use generic messages and send the email instead. | `app/actions/brand-auth.ts:118`, `app/actions/application.ts:63` | Confirmed |
| L-4 | Upload type is taken from the browser-supplied MIME type. Contents aren't checked, so a renamed file is accepted. Impact is limited because files are private and served from Supabase's domain with an allow-listed type. **Fix:** check magic bytes, and add `content-disposition: attachment` for PDFs if previews aren't needed. | `lib/agreements.ts:37`, `lib/briefReferences.ts:29` | Confirmed |
| L-5 | Bank account, IFSC and PAN are stored in plaintext columns. Access is RLS-restricted to the owner and the service role, and the disk is encrypted by Supabase, but there's no column-level encryption. **Fix:** encrypt with pgsodium or Vault, or keep only the last 4 digits once verified. | `supabase/migrations/0024_creator_payout_details.sql:22–24` | Confirmed |
| L-6 | Missing or weak headers: no `Permissions-Policy`; the landing page has no `X-Frame-Options`/`frame-ancestors` (clickjacking); `x-powered-by: Next.js` is sent; `Access-Control-Allow-Origin: *` on some HTML responses. **Fix:** set these in `next.config.mjs` headers with `poweredByHeader: false`. | `next.config.mjs` | Confirmed live |
| L-7 | `brief_target_categories` is readable by anyone, including anonymous users (brief ids and targeting). **Fix:** use `TO authenticated` with an approved-creator check, like H-1. | `supabase/migrations/0032_brief_target_categories.sql:24` | Confirmed |
| L-8 | `email_log` and `brief_events` keep recipient emails and activity indefinitely. **Fix:** define a retention period in the privacy policy and a scheduled purge. | `supabase/migrations/0042_admin_operations.sql:116` | Confirmed |

### Informational (positive findings and notes)

| ID | Note |
|---|---|
| I-1 | **RLS is enabled on all 26 public tables.** Tables with no policies (`brief_events`, `email_log`, `leads`, `brief_reference_files`, `brand_inquiries`) are therefore service-role-only, which is correct. |
| I-2 | **All 67 server actions authenticate themselves.** Admin actions call `getAdminSession()`, and creator and brand actions use the user's session and RLS. Server actions get Next's built-in Origin-vs-Host CSRF check, and cookies are `SameSite=Lax`. |
| I-3 | **Storage buckets `agreements` and `brief-references` are private with no storage policies.** Downloads go through route handlers that check admin, owning creator or owning brand, and return one-minute signed URLs. Unauthenticated requests return 404 live. |
| I-4 | **No secrets found** in git history (all branches) or in the built browser assets. `.env*` is gitignored, and modules that use the service role import `server-only`. |
| I-5 | Admin passwords are stored as scrypt hashes and compared in constant time. HSTS (2 years, preload), `nosniff` and `Referrer-Policy` are set. Portals send `frame-ancestors 'none'`. |
| I-6 | Supabase auth cookies are readable by JavaScript (the `@supabase/ssr` default). Any XSS could therefore steal creator and brand sessions, which raises the importance of H-2 and M-7. |
| I-7 | No payment gateway or webhooks exist. "Mark paid", "mark completed" and all journey changes are admin-only server actions, and creators and brands have no write access to `brief_creators`. Creator pay is shown to creators only for open briefs (`brief_pricing`), and brands can't read `brief_pricing`. |

---

## C. OWASP Top 10 (2021) assessment

| Category | Status | Notes |
|---|---|---|
| A01 Broken Access Control | **Fail** | C-1 (self-approval), H-1 (anonymous brief read), M-1, M-2, M-3. Object-level checks on routes and actions are otherwise good, and no IDOR was found in route handlers or actions. |
| A02 Cryptographic Failures | Partial | TLS and HSTS are good, and admin password hashing is good. Payout PII is plaintext at column level (L-5). |
| A03 Injection | Partial | No raw SQL; everything goes through PostgREST with parameters, and React escapes text. Unsafe URL schemes in hrefs (H-2) and HTML injection in emails (M-8). |
| A04 Insecure Design | Partial | Self-reported metrics (M-9), instant brand activation (M-10), unverified emails (M-6). |
| A05 Security Misconfiguration | Partial | Report-only CSP (M-7), public sign-up enabled (C-1), header gaps (L-6). |
| A06 Vulnerable and Outdated Components | **Fail** | Next.js 14.2.35 advisories and zod (H-4). |
| A07 Identification and Authentication Failures | **Fail** | Single-factor admin with known usernames and ineffective rate limiting (H-3, M-4); stateless admin sessions (L-2); enumeration (L-3). |
| A08 Software and Data Integrity Failures | Pass | No webhooks or deserialization of untrusted data, and a lockfile is present. |
| A09 Security Logging and Monitoring Failures | Partial | The new brief timeline and email log help. There's no admin-login audit or alerting and no anomaly detection. |
| A10 Server-Side Request Forgery | Pass | The server never fetches user-supplied URLs. Next.js SSRF advisories concern rewrites and custom servers, which aren't used. |

---

## D. Database and RLS assessment

All tables have RLS enabled (verified on the replica of all 43 migrations).

| Table | Sensitive? | RLS | Policy coverage | Weakness |
|---|---|---|---|---|
| `creators` | PII | On | own select/insert/update; admin via `is_admin()` (unused) | **C-1** insert has no status restriction; **M-1** update guard is a deny-list |
| `creator_payout_details` | Bank/PAN | On | owner `ALL`; `verified` guarded by trigger | L-5 plaintext |
| `creator_shipping_addresses` | Address | On | owner `ALL` | — |
| `creator_social_profiles` | Profile | On | owner `ALL`; admin select | M-9 self-reported counts |
| `creator_sample_links` | Profile | On | owner `ALL`; URL `^https?://` check; max 3 | — |
| `creator_categories` | Low | On | owner select; admin manage | — |
| `creator_agreement_acceptances` | Legal | On | owner insert/select | Self-approved creators can accept too (C-1) |
| `brands` | PII | On | own select; admin/service manage | M-3 status not enforced |
| `briefs` | Commercial | On | brand: own select/insert (draft/pending)/update (guarded)/delete drafts; creator: open briefs + accepted | **H-1** anonymous and creator read of all columns |
| `brief_pricing` | Commercial | On | approved creators, open briefs only | — (good) |
| `brief_creators` | Commercial | On | creator: own select; brand: select on shared briefs; admin/service manage | **M-2** brand sees rate and internal notes |
| `brief_applications` | Personal | On | creator: own select; insert only if approved and eligible | Reachable by self-approved creators (C-1) |
| `brief_approvals` | Work | On | brand: own select/update; trigger limits to responding | — |
| `deliverables` | Work | On | creator: own select/insert/resubmit with transition trigger; brand: cleared + shared | — |
| `deliverable_revisions` (0043) | Work | On | creator: own select | — |
| `brief_messages` (0042) | Communication | On | brand: own select/insert as `brand` only | M-3 inactive brands can still post |
| `brief_target_categories` | Low | On | **world-readable** | L-7 |
| `brief_events`, `email_log`, `leads`, `brief_reference_files`, `brand_inquiries` | Internal / PII | On | none (service role only) | L-8 retention |
| `admin_notes`, `admins` | Internal | On | `is_admin()` only (no rows; admins use the service role) | — |
| `categories`, `content_styles` | Public | On | world-readable; admin edit | — |
| **Storage** `agreements`, `brief-references` | Legal / brand files | Private | no storage policies; server-mediated signed URLs | L-4 type from client MIME |

---

## E. API security assessment

**Route handlers**

| Endpoint | Auth | Authorization | Result |
|---|---|---|---|
| `GET /api/agreements/[briefId]/[creatorId]/[kind]` | admin cookie or creator session | creator limited to own row (`me` or own id); 404 otherwise | ✅ |
| `GET /api/brief-references/[fileId]` | admin cookie or brand session | brand must own the brief (checked with service role + `auth_user_id`) | ✅ |
| `GET /auth/callback` | one-time token | — | ⚠️ M-5 open redirect |

**Server actions (67), grouped**

| Group | Auth check | Authorization | Result |
|---|---|---|---|
| Admin: `brief.ts` (18), `journey.ts` (12), `brand.ts`, `review.ts`, `admin-creator.ts`, `leads.ts`, `search.ts`, `approvals.sendBriefApprovalRequest` | `getAdminSession()` in every action | service role after the check; zod-validated inputs | ✅ (H-3 protects the session itself) |
| Creator: `profile`, `payout`, `address`, `agreement`, `opportunity`, `deliverable`, `creator-journey`, `creator-settings` | `getCurrentCreator()` / user session | RLS plus ownership checks before service-role use | ✅ (M-1 at DB level) |
| Brand: `brand-portal` (8), `brand-settings`, `approvals.respondToApproval` | user session plus own-brand lookup | RLS and guard triggers; `editableOwnBrief` before service-role file ops | ✅ (H-2 input, M-3) |
| Public: `submitApplication`, `brandSignUp`, `submitBrandInquiry`, `unifiedSignIn`, `loginWithPassword`, `brandSignIn`, `sendPasswordResetLink`, `adminSignIn` | rate limit (in-memory) | creates users via the service role | ⚠️ M-4, M-6, L-3 |

**Direct Supabase REST (PostgREST)** is the other "API". Anyone can call it with the anon key and, after signing up, a user JWT. Findings C-1, H-1, M-1, M-2, M-3 and L-7 all live here.

---

## F. Immediate action plan

**Fix immediately (before more creators and brands use it)**
1. **C-1:** drop the `creator creates own row` policy, add a BEFORE INSERT guard on `creators`, and disable public sign-ups in Supabase Auth.
2. **H-1:** restrict open-brief reads to approved creators and stop exposing `created_by`, `max_budget`, `estimated_pay` and `owner_email` (view or RPC, or column revokes). Stop storing brand emails in `created_by`.
3. **H-2:** allow only `http(s)` in reference links (schema and DB), and add a `safeHref` helper everywhere user URLs are rendered.
4. **H-3:** configure Upstash rate limiting, set long unique admin passwords, and add admin login alerts. Start MFA.

**Fix before public launch**
5. **M-1:** make the creators update guard an allow-list.
6. **M-2:** stop brands reading `commercial_rate`/`commercial_notes`.
7. **M-3:** enforce active status in brand policies; sign out or ban sessions on archive.
8. **M-5:** fix `safeNext` against backslashes.
9. **M-6 / M-10:** verify emails before activation, and review or approve new brands.
10. **M-8:** escape all values in email templates.
11. **H-4:** bump zod to ≥ 4.6.6 now; schedule and test a Next.js upgrade to a patched major.
12. **L-1:** use a fixed `SITE_URL` for auth links, and check the Supabase redirect allowlist is exact.

**Fix in the next development cycle**
13. **M-7:** CSP with reporting, then enforce, with nonces.
14. **M-9:** label self-reported metrics, lock them after approval, and plan Instagram OAuth (state, exact redirect URI, server-side encrypted tokens).
15. **L-2:** revocable admin sessions; **L-3:** generic sign-up messages; **L-4:** magic-byte checks; **L-6:** headers; **L-7:** categories policy.

**Security improvements for later**
16. **L-5:** column encryption for payout PII; **L-8:** retention policy for logs.
17. Admin action audit log: who changed what, including logins.
18. Automated tests that assert RLS behaviour (the replica approach used here can run in CI on every migration).
19. Dependency monitoring (Dependabot or Renovate) and a scheduled `npm audit`.
20. A real penetration test on a staging copy once the above is fixed.

---

## G. Overall security score: **45 / 100**

**How it was calculated:** ten areas, each scored 0–10 on what was verified (not on the absence of findings), then capped while a Critical issue is open.

| Area | Score | Why |
|---|---|---|
| Authentication | 5 | Supabase Auth and hashed admin passwords are sound. Admin is single-factor with public usernames, rate limiting is ineffective, and emails aren't verified at sign-up. |
| Authorization / RBAC | 3 | Every action checks the session and there's no IDOR in actions or routes, but **C-1** breaks the role model outright, and M-1, M-3 add to it. |
| Database and RLS | 5 | RLS is on everywhere with thoughtful guard triggers. H-1 leaks private brand data to the public; M-2 leaks internal pay and notes. |
| API / server actions | 8 | Consistent per-action auth, zod validation, built-in CSRF protection. |
| Input handling / XSS | 6 | React escaping and no raw HTML from users, but unsafe URL schemes (H-2) and email HTML injection (M-8). |
| Files and storage | 8 | Private buckets, server-checked downloads, size and type limits; the type comes from the client. |
| Payments and financial data | 7 | No payment surface to attack and admin-only state changes; payout PII is plaintext. |
| Headers and configuration | 6 | HSTS, nosniff and frame-ancestors are set; CSP is report-only, sign-ups are open, minor header gaps. |
| Dependencies | 3 | Next.js line has many unpatched advisories that need a major upgrade; zod is behind. |
| Secrets and deployment | 9 | No leaked secrets, service role is server-only, env files ignored. |
| **Raw total** | **60 / 100** | |
| **Cap** | **45** | A confirmed, easily exploitable Critical access-control flaw caps the score at 45 until it's fixed, however good the rest is. |

**Expected after the "Fix immediately" list:** about 75. After the "before public launch" list: about 85.

---

*All testing was non-destructive. No production data was created, changed or deleted. Write-path findings were proven on a local replica built from this repository's migrations. No secrets, tokens or private user data are reproduced in this report.*

---

## Remediation status (10 November 2026)

Checked against the code, a local replica of all 52 migrations (exercised as an anonymous visitor, a brand, a creator and the service role), and read-only checks of the live site and database.

**Status key:**
- **Fixed** means done and verified.
- **Code ready** means the fix is written but waits on a migration or a setting.
- **Accepted** means kept as is on purpose, with the reason given.

| ID | Status | What changed |
|---|---|---|
| C-1 | Fixed | The insert policy is dropped, and a trigger refuses creator inserts from user sessions (0045). Live: public sign-ups are off, and health confirms the old policy is gone. |
| H-1 | Fixed | Find work is limited to approved creators, and the brand price, brand email and owner columns can't be read by any user session (0046). Live: an anonymous read of `briefs` is refused. |
| H-2 | Fixed | Only http(s) links are accepted, every rendered user link goes through `safeHref`, and the database checks reference and video links. The Content Security Policy is now enforced (M-7). |
| H-3 | Fixed | Covered: a 6-digit code emailed at every admin sign-in (10 minutes, 5 tries per code), per-IP and per-account limits on a shared counter, and sign-in alerts. Needs email sending set up (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) so codes arrive; `ADMIN_EMAIL_CODES=off` turns codes off if email breaks, and System health shows red while it's off. |
| H-4 | Fixed | Next.js 15.5.29, React 19, zod 4.6.7. `npm audit --omit=dev` finds 0 vulnerabilities. |
| M-1 | Code ready (0052) | The creators guard is now an allow-list. A creator's own session can change only `bio`, `category_id`, `content_styles`, `languages` and the password-set stamp (set once). Verified on the replica: changing the rate band, email or status is refused, and service-role changes still work. |
| M-2 | Code ready (0052) | A user session reads only the progress columns of `brief_creators`. The rate, notes and agreement links are revoked, and the site reads them with the service role after an ownership check: brand dashboard in `lib/data/brief.ts`, creator portal in `lib/data/deliverable.ts`. Creators no longer receive the rate or notes at all. Verified on the replica: brand and creator reads of the rate are refused, while progress reads, video submission and BCN's reads still work. |
| M-3 | Fixed | Deactivating a brand, from admin or from its own settings, now blocks (bans) its Supabase login. The open session can't refresh, so it ends within the hour, and signing in again is refused. Reactivating unblocks it (`lib/loginBlock.ts`). |
| M-4 | Fixed | Rate limits use a shared database counter (0046). Upstash is optional. |
| M-5 | Fixed | `safeNext` (`lib/safeRedirect.ts`, unit tested) rejects backslashes and control characters, and resolves the path, which must stay on the site's own origin. |
| M-6 | Fixed | Every account is created without a password and becomes usable only through a set-up link sent to its email, so only the real owner can use it. A self-serve brand's link is sent only after BCN approves it (M-10). |
| M-7 | Fixed | The Content Security Policy is **enforced** on every page. It allows no outside scripts, frames or connections except Supabase, the listed video and document embeds and Vercel's preview toolbar, and sets `object-src 'none'`, `base-uri`, `form-action` and `frame-ancestors 'none'`. Inline scripts are still allowed, because Next.js needs them without per-request nonces; tightening that is a later improvement. Checked in the browser: no violations on the landing page, the sign-in and sign-up pages, admin pages, or a campaign with a creator's panel open. |
| M-8 | Fixed | Every value a person types (names, brief titles, messages, notes, links) is escaped in all email templates (`lib/emails/escape.ts`). |
| M-9 | Accepted for now | BCN decided on 2026-11-10 to show follower counts as given, with no label and no verification for now. Options for later: a bio code checked by the team, or Instagram's own login (needs a Meta app and its review). |
| M-10 | Fixed | A brand that signs up on the site starts **inactive**. BCN is emailed, and setting the brand to Active in admin sends its set-up link. |
| L-1 | Fixed | Email links use `NEXT_PUBLIC_SITE_URL`, then Vercel's own address, never the request's Origin header (`lib/siteUrl.ts`). Set `NEXT_PUBLIC_SITE_URL` once the domain is live, and keep the Supabase redirect allowlist exact. |
| L-2 | Code ready (0052) | Signing out of admin records the time, and every admin session issued before it is refused, including copies of the cookie (`lib/admin/sessionCutoff.ts`). Removing a team member already took effect on their next request. |
| L-3 | Fixed | Brand sign-up gives the same reply whether or not the email already has an account. Creator applications already did. |
| L-4 | Fixed | Uploaded agreements, signed copies and reference files must start with real PDF, JPEG, PNG, WebP or HEIC bytes (`lib/fileSniff.ts`, unit tested). |
| L-5 | Code ready (0052) | Bank account and PAN numbers are encrypted with AES-256-GCM before saving (`lib/payoutCrypto.ts`, unit tested). **Needs** `PAYOUT_ENCRYPTION_KEY` in Vercel, then `scripts/encrypt-payouts.mjs` run once for the existing rows. |
| L-6 | Fixed | Added `Permissions-Policy`, `X-Frame-Options: DENY` and `frame-ancestors 'none'` on every page, including the landing page, and `poweredByHeader: false`. **Accepted:** Vercel's `Access-Control-Allow-Origin: *` on public pages, which sends no cookies and exposes nothing that isn't already public. |
| L-7 | Fixed | Live: an anonymous read of `brief_target_categories` returns nothing. |
| L-8 | Code ready (0052) | `purge_old_logs()` deletes email log rows after 12 months and activity after 24 months, run daily by pg_cron where it's available. The privacy policy (section 8) says so. |
| I-6 | Accepted | Supabase session cookies are readable by JavaScript (the library default). The enforced CSP limits what injected script could do. |

**Left for the BCN team:**
1. Run migration `0052_security_medium_fixes.sql` in the Supabase SQL Editor.
2. In Vercel, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (admin sign-in codes are emailed), `PAYOUT_ENCRYPTION_KEY` and, once the domain is live, `NEXT_PUBLIC_SITE_URL`.
3. Run `scripts/encrypt-payouts.mjs` once.
4. If 0052 reports that pg_cron isn't available, turn on Cron in Supabase (Integrations → Cron) and run the migration's `do $$ … $$` block again.

Every item on System health should then show green.
