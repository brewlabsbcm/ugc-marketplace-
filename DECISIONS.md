# Decisions

Every decision on this project, open and closed. Closed ones are dated and **append only**: correct them with a new entry, never by editing an old one, or the record stops being worth keeping.

What the product is and what state it is in: [PROJECT_REPORT.md](./PROJECT_REPORT.md). What constrains future work: [RULES.md](./RULES.md).

---

## Open

Things that need an answer, not things that need building.

- **Who approves creators** while the full admin panel does not exist. The minimal queue in this repo works and is wired to real data, so the only question is whether Nupur's panel replaces it before launch. A creator can apply on day one, so someone needs a row in `admins` either way.
- **Existing roster onboarding.** How BCM's roughly 100 current creators get imported and invited to claim a profile, and who chases them for their details. Nothing is built for this, and they must not be asked to fill in the application.
- **Payout model.** Rate bands set by BCM versus creators quoting freely, payment split on casting versus on delivery, and TDS and GST handling. Needs BCM's CA before it is finalised. Phase 2, but the fields are captured from day one.
- **Verifying payout details.** The `verified` flag exists and only the service role can set it. Nothing in the product sets it, so BCM flips it in the Supabase dashboard today. Decide whether that is good enough or whether it needs a surface.
- **Portfolio video, revisited.** Phase 1 is links only and that is settled. If uploads are wanted later it means a hosting and transcode provider and a preview clip strategy, and it is its own piece of work rather than an addition to the form.
- **Ownership of what shipped.** `PROJECT_REPORT` assigned Admin, the Supabase schema and `lib/data/*` to Nupur. The Phase 1 rebuild built all three. She should review `feat/phase-1-rebuild` before it merges, and the six dependencies below still need her agreement per RULES.md.

---

## Closed

### 2026-08-19: Marketplace to managed network

**The product is no longer a three sided marketplace. It is a Black Coffee Media managed UGC network.**

The old model had creators and brands both holding accounts, brands browsing and requesting creators directly, and admin acting as a rubber stamp between them. The new model is that BCM owns and manages the creator roster, and admin is BCM operating it rather than approving someone else's transaction.

**Brands do not hold accounts and do not interact with creators through the product at all.** Work reaches a creator because BCM brings it to them, not because a brand found them in a grid.

#### Why

The marketplace model was written against a rough, incomplete plan. Three things were wrong with it:

- It assumed brand self-serve demand that does not exist yet. BCM's business today is managed service: it already runs roughly 100 creators and sells to brands directly. A brand-facing product served nobody who was actually going to use it.
- It put the hardest problems first. Discovery, briefs, pitching and matching are all Phase 2 problems that only matter once there is a roster online and a brand willing to self-serve. Neither is true yet.
- It made admin a rubber stamp on a transaction rather than the operator of a roster, which is the opposite of how BCM actually works.

#### What this cost

Task 1 deleted roughly 5,500 lines: `/client/*`, `/discover`, briefs end to end, pitches end to end, the requests system, admin reports, the admin overview, the client and brief approval queues, and every mock and seeded record behind them. The home page lost its work rail, how-it-works sequence, refusals list and split tiles, all of which existed to sell the marketplace to a brand.

That is the right trade. None of it was load bearing for the thing being built, and leaving it in place would have meant maintaining two models at once.

#### What is still true from the old model

The creator approval flow, unchanged in concept: a creator applies, the record is created as `applied`, they are signed in and land on a dashboard showing a waiting state, and BCM moves them to `in_review` then `approved` or `rejected`. That was always the good part.

The design system, the motion library, and the Hinglish voice on the creator funnel also carry over untouched.

---

### 2026-08-19: Supabase, and authorization in the database

Postgres, Auth, and RLS from one provider, with Next.js Route Handlers and Server Actions rather than a separate server.

**Row Level Security on every table is the actual security boundary, not React and not middleware.** A creator reaches only their own row because the database refuses to return anyone else's, so the server-side reads in `lib/data/creator.ts` do not filter defensively. The middleware redirect is a convenience, not a guard.

Two consequences worth knowing:

- Admin is membership in an `admins` table, checked by a `SECURITY DEFINER` function the policies call. It is not a role claim, and not the hardcoded `admin` / `blackcoffee2026` credential that used to sit in the source.
- The service role key bypasses RLS entirely, so it is used in exactly two places: minting the auth user during application submit, which cannot happen under a session that does not exist yet, and BCM verifying payout details. `lib/supabase/admin.ts` imports `server-only` so using it from a client component is a build error.

### 2026-08-19: Payout details are the strictest table in the project

`creator_payout_details` holds account numbers, IFSC, UPI IDs and PAN. It gets treatment nothing else does:

- Readable and writable by the owning creator and the service role. **Admins are deliberately absent from its policies**, so no admin surface can read an account number.
- A trigger blocks a creator marking their own details verified.
- The account and PAN numbers are masked to their last four digits in `lib/data/creator.ts` before they leave the server. The full values are never sent to the browser, which is why replacing them means entering them in full rather than editing a prefilled field.
- Nothing logs the form's input.

### 2026-08-19: Magic link, no passwords

Supabase Auth email magic link for both creators and admins, delivered over Resend as Supabase's SMTP provider. No passwords, so no password reset flow, no password storage, and no credential to leak.

The returning-creator login passes `shouldCreateUser: false`. Without it anyone could mint an auth user with no application behind it.

Application submit is the one place this bends: it mints the auth user with the service role, then burns a one-time token immediately to establish the session, so a creator lands on their dashboard without going to their inbox first. They still get a link for next time.

### 2026-08-19: Dependencies added

All pre-approved in the rebuild brief.

| Package | For |
|---|---|
| `@supabase/supabase-js`, `@supabase/ssr` | Database, auth, and the cookie-based session across Server Components |
| `zod` | Validation, defined once in `lib/schemas/` and imported by both the form and the action |
| `react-hook-form`, `@hookform/resolvers` | Form state, in `onTouched` mode |
| `lucide-react` | Every icon in the product. No emoji anywhere |
| `lenis` | Smooth scroll, wired into the GSAP ticker |
| `server-only` | Makes importing the service role client from a client component a build error |

Resend is **not** an npm dependency. It is configured as Supabase's SMTP provider in the dashboard, so Supabase sends the mail and the app never calls Resend directly.

### 2026-08-19: One selector control

Bordered rectangular tiles with a check state (`components/shared/OptionTile.tsx`), used for every pick-from-a-set in the product: category, content styles, languages, shoot setup, turnaround, rate band, and the quiz on `/become-a-creator`.

This replaced oval outlined chips, which were rejected on sight. The `Tag`/`Chip` component that produced them is deleted rather than left available to reach for.

Single and multi select differ only in ARIA role and in whether a click replaces or toggles. They are the same component because two selector components become three.

### 2026-08-19: Application form shape

Decided with Dhruv before the rebuild:

- **Two column layout.** Numbered step list and the Hinglish beat on the left, inputs on the right. Stacks below 860px, where the step list collapses to the current step so it does not push the inputs below the fold.
- **Cardinality.** Category, shoot setup, turnaround and rate band are single choice. Content styles and languages are multi.
- **Beat cards** keep the voice on every step: a full card on the first and last, a single quiet line on the middle three. Five identical cards wears thin.
- **Validation on blur, then live once touched.** Never scolds mid-typing, never leaves a field red after it is corrected.
- **Follower count** is collected once beside the Instagram handle, and stored on the primary social profile row rather than on `creators`, because reach belongs to an account and a creator with three platforms has three numbers.
- **Rate band stays**, even though BCM sets what a creator is paid. It is useful as an expectation-setting signal at application time.

### 2026-08-19: Portfolio video is links only

Phase 1 collects Instagram and other profile handles, plus up to three optional sample links. **No file uploads.**

Real video upload means a hosting provider, a transcode pipeline, upload progress, storage limits and a moderation surface. That is its own piece of work and gets its own scoping. BCM watches the work where it already lives.

### 2026-08-19: Languages render in their own script

Never transliterated into English. Hanken Grotesk carries no Devanagari, Tamil, Telugu, Bengali, Gujarati, Malayalam, Gurmukhi, Kannada or Arabic glyphs, so the nine matching Noto Sans subsets are loaded through `next/font` behind a `--font-indic` stack token. Without it the language list renders in nine different typefaces.

Urdu is right to left, and `dir="rtl"` goes on the label element itself, never on its container, or the surrounding layout flips with it.

### 2026-08-19: Home is a coming soon page

One centred line, "Something good is brewing.", and nothing else in the body. No email capture: creators already have a route in through the menu, and a capture field would compete with the only action that matters.

The entrance transition reads `welcome to blackcoffee.ugc`, staggering up out of a clipped mask before the black screen lifts. It runs once per browser session, and `sessionStorage` is read during the first render so a repeat visit or a client-side navigation back to home never mounts the overlay and never flashes black. `prefers-reduced-motion` skips it entirely rather than shortening it.

The header is a logo and a hamburger at every breakpoint, including desktop. It never becomes a horizontal nav. The menu holds two destinations: Become a creator, and Admin login.

### 2026-08-21: Admin login moves to email + password, separate from Supabase Auth

**Admins no longer use the magic-link flow described in "Magic link, no passwords" above.** They authenticate with email and password against two hardcoded addresses, checked in the app layer rather than through Supabase Auth. This corrects that entry rather than editing it, per this file's own rule.

Why: admin access needed to be provably restricted to exactly two people, independent of anything reachable through the creator auth surface. Reusing `signInWithOtp` meant one server action and one Postgres auth flow serving both portals, distinguished only by a hidden `portal` form field — easy to get wrong as requirements changed, and not a real boundary on its own.

- The two addresses (`dhruv@blackcoffee.media`, `nupur@blackcoffee.media`) are a hardcoded allowlist in `lib/admin/credentials.ts`, not a database table. Each password exists only as a scrypt hash in an env var (`ADMIN_DHRUV_PASSWORD_HASH`, `ADMIN_NUPUR_PASSWORD_HASH`), generated with `npm run admin:hash-password`. No plaintext password is ever written to disk or committed.
- Session is a signed cookie (`bcm_admin_session`), not a Supabase session: HMAC-SHA256 over `{email, exp}`, keyed by `ADMIN_SESSION_SECRET`, verified with Web Crypto so the same check runs in edge middleware and in Node. 12h expiry, httpOnly, `secure` in production.
- **Admins have no `auth.users` row, so RLS cannot gate them.** `middleware.ts` protects every `/admin/*` path by checking the cookie, and `lib/data/admin.ts` / `app/actions/review.ts` read and write through the service-role client instead of the RLS-bound one. The `admins` table and `is_admin()` RPC from the original schema still exist and are harmless, but nothing on the admin path consults them anymore.
- `addAdminNote` in `app/actions/review.ts` isn't wired into any UI yet, and its `author` column is a `not null` foreign key to `auth.users`. It needs a migration before it can be turned on, since an admin identity no longer lives there.

### 2026-08-25: Approve/Reject was silently broken since the admin auth rebuild

**Migration `0004_admin_review_via_service_role.sql` fixes it.** `guard_creator_review_fields()`, the trigger that stops a creator editing their own `status`/`reviewed_at`/`reviewed_by`, only let a write through when `public.is_admin()` was true — which needs `auth.uid()` to match a row in `admins`. Every write from `reviewCreator()` since 2026-08-21 has gone through the service-role client instead, where `auth.uid()` is null, so `is_admin()` was always false and the trigger rejected every Approve/Reject with "review fields are set by BCM, not by the creator." `reviewCreator()` reported this as "Could not update this application." — the admin panel looked wired up and wasn't.

This is exactly the gap the 2026-08-21 entry should have caught: moving admin off Supabase Auth changed who `auth.uid()` resolves to everywhere in the database, not just in the app layer, and this trigger was the one place still keyed to the old identity. The fix adds `auth.role() = 'service_role'` alongside `is_admin()` in the trigger's bypass check — an addition, not a loosening, so nothing that could write before is affected.

Found while building the Approved/Archived admin views (same day): testing the status transition directly against the DB surfaced the trigger error immediately. The three-migration run in `supabase/README.md` §2 becomes four; run `0004` even on an existing project.

### 2026-08-25: Approved and Archive admin views

Two new pages, both reading the same `getCreatorQueue()` fetch `CreatorQueue` already used — no new query, just two more filtered client-side views of it.

- **`/admin/creators/approved`**: `status === 'approved'`, with a category filter and a default sort by category. The filter list is pulled from `getCategories()` (`lib/data/options.ts`) — the same source and order the application form itself uses — rather than derived from whichever categories happen to already have an approved creator. A category with zero approved creators still shows up as a real, selectable option with a `(0)` count, instead of silently not existing until someone's approved into it.
- **`/admin/creators/archived`**: `status === 'rejected'`, read only. No restore action — nothing asked for reversing a rejection, and it wasn't worth guessing at what that flow should look like.
- The pending queue's "All creators" tab was dropped as part of this: redundant now that Pending/Approved/Archived are three dedicated views, and a fourth blended one was more confusing than useful.
- "Approved on" / "Rejected on" dates come from `reviewed_at`, which `stamp_creator_review` (see `0001_init.sql`) already auto-stamps on every status change. No app code sets it — an earlier attempt to set it explicitly in `reviewCreator()` was redundant and got reverted, since the trigger overwrites it with its own `now()` regardless of what the client sends.

**Instagram handles are now clickable**, deep-linking to `instagram.com/<handle>` — every other platform stays plain text. This needed `CreatorRow.social_handles` (a pre-flattened `"platform: handle"` string array) restructured back into `social_profiles: {platform, handle}[]`, since the string form threw away the one thing needed to single out Instagram at render time. `components/admin/SocialHandleList.tsx` is the one place this renders, shared by all three admin views rather than copied three times.

**Correction, same day:** the "no restore action" call above didn't survive the day — see below.

### 2026-08-25: Approved ↔ Archived is now two-way, and client briefs ship

**Approved and Archive gained actions.** "Move to archive" on Approved and "Move to approved" on Archive, both just `reviewCreator()` with the other status — no new status, no new action function, the trigger fix from earlier today already covers arbitrary transitions between the two.

**Client briefs are a deliberate, scoped exception to "this is not a marketplace."** BCM shortlists approved creators and emails a pitch to a client's inbox. See the same-day note added to `PROJECT_REPORT.md` §1, which is the document RULES.md names as the only thing with authority to carve out that exception. The distinction that keeps this from being the deleted marketplace model: the client never gets an account, never sees an in-app page, never interacts with the product — the brief leaves the system as an email and nothing comes back in. Public brief boards, creator-to-brand pitching, and brand self checkout are still fully out of scope.

- **No standalone `shortlists` table.** A shortlist is just the creators attached to one brief (`brief_creators`), decided because nothing yet needs a shortlist reused across multiple briefs — add the table later if that changes, per RULES.md's no-abstraction-before-three-places rule.
- **`briefs.created_by` is `text`, not a uuid FK to `auth.users`.** This is the second time that FK shape has bitten this codebase (`admin_notes.author` hit it first and is still unfixed, see the 2026-08-21 entry) — admins have no `auth.users` row since the auth rebuild, so a new table gets this right from the start instead of inheriting the same landmine.
- **The app calls Resend directly for the first time.** Every email before this (magic links) is Supabase calling Resend on its own via SMTP config in the dashboard — the app itself never touched Resend's API. Sending a brief is a plain `fetch` to `api.resend.com`, not the `resend` SDK: one call site doesn't earn a new dependency. Needs `RESEND_API_KEY` and `BRIEF_SENDER_EMAIL`; `sendBrief()` fails with a clear message rather than crashing if either is unset.
- **No RLS policies on `briefs`/`brief_creators`, same pattern as `admin_notes`.** Zero creator or anon access under any query; the admin session cookie is the only gate, enforced at the service-role call site.
- Migration `0005_briefs.sql` has to be run by hand in the SQL Editor, same as `0004` — no direct Postgres connection was available to run it automatically.

### 2026-08-26: Home stops being a coming soon page

**Corrects the 2026-08-19 "Home is a coming soon page" entry rather than editing it, per this file's own rule.** Home is now a full marketing landing page — animated loader, hero, a scroll-lit statement line, a five-step "application to payout" walkthrough, a marquee CTA band, footer. Supplied as a finished design (markup, CSS, vanilla JS) and ported into the existing component/token system rather than dropped in as raw HTML.

- **Fonts needed less new work than expected.** The supplied design's display and mono faces (Bricolage Grotesque, JetBrains Mono) turned out to already be this project's global `--font-display` / `--font-mono`, loaded in `app/layout.tsx` since the Phase 1 rebuild — the landing page and the rest of the product were already drawing from the same type system without anyone intending that yet. Only the body face (Instrument Sans) was new, added as its own `--font-landing-body` variable, scoped to `components/home/` only — the rest of the product still reads body copy in Hanken Grotesk. Colors were treated the same way: `--bcm-black`/`--bcm-crema`/`--bcm-ash`/`--bcm-accent` already existing tokens map closely enough onto the source design's palette that nothing new was needed there at all.
- **The old entrance overlay (three words, `sessionStorage.bcm_intro_seen`) is replaced by the new design's numeric loader**, not layered alongside it — two first-load intros would be one too many. The new `LandingLoader` keeps the same contract: skip on repeat visit, skip entirely under `prefers-reduced-motion`, decided during the first render so neither ever flashes.
- **`components/home/Header.tsx` and `Footer.tsx` (the hamburger-menu header from the 2026-08-19 entry) are deleted, not kept as unused code.** Nothing else in the app imported them — home was always their only caller — so RULES.md's "delete dead code" applied cleanly once `HomePage.tsx` stopped composing them.
- **Caught after the fact: the first pass dropped the Admin login entry point, then it got removed again on purpose (2026-09-01).** The old hamburger menu was the *only* place in the entire app that linked to `/admin/login`, so it was added to the footer's link list. Explicit instruction later reversed that: admin login should be reachable by URL only, exactly like `/brand/login` already is — nothing links to either from the public site, matching the original 2026-08-19 intent ("nothing links to `/admin/login` except a person typing it directly") that the footer link had quietly broken. The route itself is untouched, only the link is gone.
- Hero headline size was reduced from the supplied design's `clamp(52px,13.4vw,232px)` to `clamp(38px,9.6vw,168px)` on request — the rest of the type scale is untouched.
- The heaviest interactions (custom cursor, magnetic CTA, hover-follow card in the steps section, scroll-velocity page skew) are hand-rolled `requestAnimationFrame` loops ported close to the supplied vanilla JS, not GSAP — the source design didn't use GSAP and mixing two animation systems for the same page risked fighting itself for less fidelity, not more. `lib/animation/gsapConfig.ts`'s `prefersReducedMotion()` is still the one shared reduced-motion check throughout, so this doesn't fragment that convention.

### 2026-08-26: Two bugs from calling a Server Action directly, not through a form

Both surfaced the same way: the page after submitting a new brief broke.

- **`createBrief()` called `redirect()` at the end, but `BriefForm` invokes it as a plain function from a click handler, not via `<form action={...}>`.** That combination doesn't resolve cleanly client-side — every other `redirect()`-ending action in this codebase (`adminSignIn`, `signOut`) is bound to a real form action, which is the supported path. Fixed by having `createBrief()` return `{ok, briefId}` instead, and `BriefForm` calls `router.push()` itself on success. Worth remembering for any future action called as a direct function reference: don't end it with `redirect()`.
- **`DataTable` attached `onClick` to every row unconditionally**, even with no `onToggleExpand` passed. Invalid the moment it's rendered from an actual Server Component, which is exactly what `BriefList` is — the three earlier admin views (`CreatorQueue`, `ApprovedCreators`, `ArchivedCreators`) all happen to be Client Components, which is why this was never hit before now. Fixed in `DataTable` itself (`onClick={onToggleExpand ? () => onToggleExpand(row.id) : undefined}`), not papered over by making `BriefList` a Client Component it didn't need to be.

### 2026-08-26: Categories become admin-managed and many-to-many

**A creator can now carry more than one category, and admin adds/removes them independently of whatever the creator originally applied under.** Two options existed — let admin override a still-single category, or make it genuinely multi-value — the latter was chosen because "add to other categories and remove from some" only makes sense if more than one can be true at once.

- **`creators.category_id` is untouched, deliberately.** It stays the creator's own pick — the application form (`RegisterWizard`) and their own profile editor (`ProfileEditor`, `saveProfile`) still read and write it exactly as before, unchanged. The new `creator_categories` join table (migration `0006`) is a separate, admin-owned set, seeded once from every creator's existing `category_id` so admin starts from where creators already are rather than from empty. The two are allowed to drift apart after that point — a creator's self-described category and how BCM actually classifies them for pitching are treated as different things that happen to start in sync, not one column with two writers.
- **Every admin-facing read of "category" was repointed at `creator_categories`**, not left half-migrated: `CreatorRow.category_label` (a single string) became `CreatorRow.categories` (a list), and every call site — `CreatorQueue`, `ApprovedCreators` (filter and sort), `ArchivedCreators`, `BriefForm`'s shortlist picker, the brief email template in `app/actions/brief.ts` — was updated to join/filter/sort against the list. Leaving even one of those reading the old single value would have meant admin editing categories in one place and a filter elsewhere silently not reflecting it.
- **The join query is two flat one-hop queries merged in code, not one nested two-hop `select`.** `lib/database.types.ts` is hand-maintained (see every earlier migration's entry) with empty `Relationships` arrays throughout, since nothing here can safely fabricate the join metadata `npm run types:db` would normally generate against a real linked project. A one-hop embed already needs the same intersection-cast trick (`row as typeof row & {...}`) the rest of this file uses to get past a `SelectQueryError` at the type level; a nested two-hop embed risks the wrong shape at runtime too, which is a worse bug to chase than one extra query.
- **New admin capability: editing a creator's profile at all.** Before this, admin could only move `status` — every other field (`name`, `city`, `phone`, `email`, `content_styles`, `languages`, `shoot_setup`, `turnaround`, `rate_band`, `bio`, `availability`) was creator-write-only. `app/actions/admin-creator.ts` covers exactly that list and nothing more — payout details stay off the admin surface entirely, per the standing rule in `RULES.md`. Social profiles and sample links are also not on this form; nothing asked for those yet.

### 2026-08-31: A slice of Phase 2 pulled forward — brand share links, on purpose and narrowly

**A brand can now view a live, read-only dashboard for one brief, at a public link, with no account and no login.** The initial ask was much bigger — "brand dashboards," a shareable login, tracking "campaigns" — which is Phase 2 by name in `PROJECT_REPORT.md` §2 ("Brand accounts, campaign and casting workflow, deliverable tracking"). What actually got built is deliberately much thinner than that ask, chosen option by option:

- **Access is an unguessable link, not an account.** `briefs.share_token` (migration `0007`, 256-bit random via `pgcrypto`, unique) is the only gate on `app/b/[token]/page.tsx`. No brand login, no third auth system alongside creator and admin. The token is permanent — sharing it once is enough, the page always reflects current state, nothing needs re-sending.
- **"Campaign" is not a new concept — it's a Brief, extended.** `brief_creators.status` (`pending → in_progress → delivered → approved`) is the entire tracking model: no deliverable files, no due dates, no revision rounds. Admin sets it from a dropdown in `BriefForm`; the brand page just reads it via `StatusPill`.
- **Read-only, strictly.** No approve/reject, no comments, no messaging. A brand viewing status is not "interacting with creators through the product" in the sense `RULES.md` excludes — there is no action to take, nothing written back, nothing that reaches a creator.
- **A draft brief's share link shows nothing.** `getBriefByShareToken()` returns `null` unless `briefs.status === 'sent'`, and the page renders the same generic "not available" message whether the token is wrong or just not published yet — it must never confirm a guessed token is real but unpublished.
- **Only safe fields are ever queried for this page, not just unrendered.** `getBriefByShareToken()` selects `creators.id, full_name` alone — never `phone`, `email`, or `city` — because those fields reaching a Server Component's data object would serialize into the page's own payload regardless of whether any JSX displays them. Filtering at the query is the actual boundary; filtering at render time is not.
- **The original "send email" step is gone entirely, not replaced with a lighter version.** `sendBrief()`, its Resend `fetch` call, and the HTML-email builder are deleted — not kept as a fallback, not moved to auto-fire on status change. Admin copies the link and shares it outside the app (WhatsApp, their own email) exactly once; the brand's own page has no email capture or notify-me feature either. `RESEND_API_KEY`/`BRIEF_SENDER_EMAIL` are removed from `.env.example` since nothing in the app calls Resend anymore.
- **Still fully out of scope**: brand accounts of any kind, a brand seeing more than one brief, deliverable uploads, due dates, revision tracking, and any brand-to-creator interaction. Building more of Phase 2 later is a separate, equally deliberate decision — not an extension implied by this one.

**Found testing this: `/b/[token]` needs `export const dynamic = 'force-dynamic'`, and no other route in this app does.** Every other page that reads live data also calls `getAdminSession()` or `getCurrentCreator()`, which reads `cookies()` — Next's automatic dynamic-API detection forces the whole route out of static/cached rendering as a side effect, whether anyone intended that or not. This page has no session check at all by design (the share token is the only gate), so nothing was forcing it dynamic, and it briefly served a stale cached snapshot from before a status change. If a future route is ever public with no cookie/session read, it needs this same explicit opt-out — relying on "some other page in this app accidentally does it" isn't a real pattern to depend on.

### 2026-09-01: The share-link brief model is replaced by real brand accounts, with Briefs kept as a named object per brand

**Corrects the 2026-08-31 entry rather than editing it, per this file's own rule.** That entry deliberately chose the thinnest version of "brand dashboards": an unguessable link, no login, read only. The actual ask, made explicit in full five days later, was the version that entry chose against — brand accounts, an admin-managed brand roster, and a real accept/reject workflow the brand acts on themselves. `briefs`/`brief_creators`/`share_token` from `0005`–`0007` are dropped outright (migration `0008`) and rebuilt: `brands` (the account) plus a new `briefs` (title, message, `brand_id`) and `brief_creators` (shortlist + decision), rather than a flat per-brand shortlist with no separate identity. First pass of this migration collapsed brief and brand into one flat shortlist; corrected after direct feedback that a Brief needed to stay its own named thing, since a brand can have more than one over time — "Diwali Campaign" and "Summer Launch" as two separate shortlists under the same brand account, not one running list.

- **Brands are Supabase Auth accounts, not env-var credentials like admin.** The reasoning that put admin on a bespoke cookie system doesn't apply here: admin is exactly two fixed people, a brand is an admin-created, unbounded-count, dynamic entity — the same shape creators already are. `brands.auth_user_id` mirrors `creators.auth_user_id`. Signing in is a password grant (`supabase.auth.signInWithPassword`), not a magic link, because admin sets the password at creation time and there's no inbox step to route through — but it's still Supabase Auth underneath, still a `use client` login form, still `middleware.ts` refreshing the session like every other portal. No third bespoke auth system got built.
- **A Brief belongs to exactly one brand (`briefs.brand_id`) and has no publish step, no status, no share link.** It's visible in its brand's dashboard the instant it exists — gated by the brand's own RLS-scoped Supabase session, not by anyone having a URL. `created_by` is the admin's email (text), not a uuid FK to `auth.users` — the same shape `admin_notes.author` got wrong originally and the old `briefs` got wrong the first time; this one starts correct.
- **RLS is the real boundary for brand/brief data, the same way it already is for creators — and this is a genuine improvement over the model it replaces.** The share-link version's only gate was "do you know the token," checked in application code. `brief_creators_guard` (trigger) plus RLS policies (joining `brief_creators` → `briefs` → `brands`) mean a brand's Postgres session — not app code — is what stops them from reading another brand's briefs, reassigning a shortlist entry, or touching any column but `decision`. Admin (service role) is exempted from all of it, same pattern as every other admin-vs-creator trigger in this schema.
- **No self-signup**, per explicit instruction: admin creates the brand row and sets the initial password via `admin.auth.admin.createUser()`. There's no public `/brand/signup`.
- **No logo field.** Asked about directly, answer was "not needed" — brand info is name, contact email, contact phone, status only.
- **Accept/Reject is a real, brand-initiated write now**, not a read-only status view: `app/actions/brand-portal.ts#submitDecision` runs under the brand's own session, scoped by `briefId` + `creatorId`, and is the only way `brief_creators.decision` changes from the brand side. Admin can still override any decision directly (`adminSetDecision`, service role) — point 5 of the request was explicit that admin retains full edit access to everything, including what a brand already decided.
- **`decided_at` auto-stamps on decision change** (`stamp_brief_decision` trigger), the same pattern `stamp_creator_review` already established for creator status — no app code sets it directly, so admin's override and the brand's own click stamp identically.

**Found testing this: a brand's own dashboard read the creator table through the RLS-bound client and got back blank names.** `getBrandDashboard()` used the brand's own session for every query, including `creators`/`creator_categories`/`creator_social_profiles` — but none of those tables has a policy granting a brand read access at all, only a creator reading their own row. RLS doesn't error on that, it just silently returns nothing, so every shortlisted creator rendered with an empty name, no category, no Instagram link. Fixed by splitting the query: the RLS-bound client still decides *which* `brief_creators` rows a brand is allowed to see at all — that's the real authorization boundary — but once that query returns a set of creator_ids, fetching their display details goes through the service-role client. Safe specifically because those ids already passed the RLS-scoped check; escalating privilege after authorization, not instead of it. Verified directly against Postgres with a brand's real access token, not just through the app: confirmed a brand can accept/reject its own shortlisted creator and `decided_at` stamps correctly, confirmed `brief_creators_guard` rejects an attempt to reassign a row to a different brief, and confirmed RLS rejects an attempt to insert a new shortlist row (only admin/service role can shortlist a creator to a brief).

### 2026-09-01: Portfolio link as the Instagram fallback, and a real gap it exposed

**`SocialHandleList` (admin) and each brand's creator card now fall back to the first sample link when there's no Instagram handle**, instead of showing nothing. Instagram is still required at application (`socialProfilesSchema` in `lib/schemas/creator.ts` is unchanged — "Instagram handle zaroori hai" still holds), so this is defensive rather than fixing a gap the form can currently produce — it protects against any future loosening of that rule, an admin edit that clears it, or simply a creator whose Instagram isn't worth showing.

- **Real gap this surfaced**: `ShortlistEntry` (`lib/data/brief.ts`) never carried `sampleLinks` at all — the brief/brand rebuild on 2026-08-31 dropped it. Every brand-facing card was already missing portfolio links entirely, Instagram present or not; this wasn't purely a hypothetical no-Instagram case. Fixed by adding a `getSampleLinksByCreator` helper (same one-hop-per-table pattern as `getInstagramHandlesByCreator`) and wiring it into `getShortlist()`.
- **Admin's fallback lives in `SocialHandleList` itself**, not duplicated at each of its three call sites (`CreatorQueue`, `ApprovedCreators`, `ArchivedCreators`) — an optional `sampleLinks` prop, falls back only when no `instagram` entry exists among `profiles`.
- **Verified against real data, not just code review**: temporarily removed a real creator's Instagram row and added a sample link, confirmed both the admin queue's underlying data and a throwaway test brand's dashboard actually rendered "Portfolio →" linking to the sample link, then restored the creator's Instagram row byte-for-byte (same row `id`, same `created_at`, same `follower_count`) and deleted the temporary sample link. A second brand ("bcm test", real data left over from someone else testing this feature) happened to have this exact creator shortlisted — deliberately left untouched rather than reusing it, since resetting its password to log in would have locked out whoever's actively using it.

### 2026-09-07: Tri-party script/video approval — sequential, with a full revision loop

**Creator submits a script, then a video once the script clears; each goes through admin first, then the brand, in that order every time.** Two decisions were confirmed directly before building this: sequential rather than admin-and-brand-independently, and a real revision loop rather than rejection being terminal. A rejection at either step sends it back to the creator, and — deliberately — a resubmission restarts the whole sequence from admin, not from wherever it was rejected. A brand-requested change gets an admin look too, not a silent pass-through, since admin is the operator everywhere else in this product.

- **One row per `(brief, creator, type)`, not a history table.** `deliverables` (migration `0009`) gets overwritten on resubmission with a `revision` counter — nothing has asked to see past attempts yet, only the current one.
- **Creators can see their own briefs for the first time.** `briefs`/`brief_creators` had zero creator-facing RLS policies before this — the whole tri-party loop needs a creator to know which briefs they're accepted on, so this migration adds exactly that (additive: brand/admin policies on those two tables are untouched, multiple permissive SELECT policies OR together in Postgres).
- **`pending_admin` is invisible to the brand at the RLS level, not just hidden in the UI.** `deliverables` has no policy granting a brand read access to a row in that state at all — the sequential order is enforced by the database, the same way `admins`-only tables already work elsewhere in this schema. Same reasoning as the video-needs-approved-script rule: also enforced in the `insert` policy itself (a creator's own session talks to Postgres directly and could otherwise skip straight to a video).
- **RLS decides who can touch a row at all; a trigger (`guard_deliverable_transition`) decides which transition is legal and forces the fields that come with it**, rather than trusting whatever the client sends — the established pattern from `guard_creator_review_fields`/`brief_creators_guard`, extended here to arbitrate between two different non-admin actors (creator vs. brand) on the same table instead of just one. A creator can only update a row that's `rejected`, and doing so always resets it to `pending_admin` with `rejected_by`/`feedback` cleared and `revision` incremented, regardless of what fields the update statement included. A brand can only update a row that's `pending_brand`, and only its `status`/`feedback` — `content`, `revision`, and every foreign key are hard-blocked from changing under a brand's own session.
- **Admin's own review action sets every field itself** (`status`, `rejected_by`, `feedback`, `admin_decided_at`) rather than relying on the trigger, because admin runs on the service role, which bypasses the trigger entirely by design — same as every other admin-vs-creator/brand guard in this schema. Admin "approving" a deliverable doesn't mean done: it sets `pending_brand`, not `approved` — only the brand's own approval reaches that state.
- **Still a real gap, called out rather than silently left**: no way for a creator to see *past* revisions, no notification when a review actually happens (creator/brand/admin all have to check back), and no distinction between a script and video's revision history beyond the current row. None of that was asked for; adding it would be a separate, deliberate decision the same way this one was.

**Found testing this: two distinct RLS infinite-recursion bugs (`42P17`), neither hit until a real creator session actually exercised the new policies.** Postgres evaluates every permissive policy on a table for any access to it, regardless of which one the current query "needs" — so a raw subquery from one policy into another table, whose own policy queries back into the first, is a real cycle the moment either table is touched, not a hypothetical one. Same root cause both times, same fix both times: move the cross-referencing check into a `security definer` function (the established pattern this schema already used for `is_admin()`), so the check runs as the function owner and isn't itself subject to RLS.
  - **Cross-table cycle**: `briefs`' new creator-facing policy queried `brief_creators` directly; `brief_creators`' existing brand policy queried `briefs` right back. Fixed (`0010`) with `creator_accepted_on_brief()`.
  - **Self-referential cycle**: `deliverables`' own insert policy queried `deliverables` itself (the video-needs-approved-script check), and — found only after `0010`, on the next real submission attempt — *also* queried `brief_creators` raw from within the same policy, which loops back through `briefs` into the first cycle. Two raw subqueries in one policy, found one at a time because each only surfaced once the code path behind it actually ran. Fixed (`0012`, after an interim `0011` that only caught the first of the two and apparently never fully applied) with `creator_has_approved_script()` plus reusing `creator_accepted_on_brief()` for the second.
  - `0012` is written idempotently (`create or replace function`, `drop policy if exists`) specifically because of the `0011` confusion — safe to run regardless of exactly which prior statements did or didn't take effect, rather than depending on the SQL Editor's history being trustworthy.
  - **Verified end-to-end against the live database with real sessions, not just fixed and assumed working**: a real creator access token submitted a script (blocked from the brand's own token while `pending_admin`), a service-role admin approval moved it to `pending_brand`, the brand's own token could then see and approve it. A video insert under the creator's token succeeded only once the script was `approved`. Both rejection paths were exercised directly — admin rejects, brand rejects — and both correctly triggered the trigger's full-restart behavior (`revision` incremented, `status` back to `pending_admin`, `rejected_by`/`feedback` cleared) rather than reopening at the step that rejected it. All test rows (a throwaway brand, its auth user, one brief, one shortlist entry) were deleted afterward; the real creator record used to generate a session (Siddarth) was left untouched.

### 2026-09-09: Admin flow redesign — the real campaign lifecycle, not just script/video

**The admin side covered creator applications and the tri-party script/video loop, but nothing in between**: once a brand accepted a creator, commercials, MOU, shipping, and finalization all happened outside the platform with zero record of them. Explicit ask was to redesign this around the real end-to-end flow — Brand → Brief → Shortlist → Share with Brand → Brand approval → Commercials/MOU/shipping → Script → Video → Feedback/Revisions → Completed — while reusing everything that already worked rather than rebuilding it. Two decisions were confirmed directly before building: **Share with Brand gates the whole brief** (title, message, and shortlist all invisible until shared — one clean gate, no partial-visibility states), and the new lifecycle stages are **flat nullable timestamp/status columns** on `brief_creators` (migration `0014`), the same lightweight pattern `deliverables.admin_decided_at`/`brand_decided_at` already established, not a separate event-log table.

- **Reused outright, not rebuilt**: `brands`, `briefs`, `brief_creators.decision` (this *is* "Brand approval" in the new workflow), and the entire `deliverables` subsystem — its RLS, `guard_deliverable_transition` trigger, `DeliverableReview`, `StepTracker`, `ApprovalsQueue`. "Script shared → Video submitted → Feedback → Revision(s) → Final approval" is exactly what the tri-party system already does; `CreatorJourney` (new, replaces `DeliveryJourney`) just wraps it as one section inside a longer per-creator view instead of duplicating it.
- **The share gate is enforced by RLS at every table that touches a brief, not filtered in app code.** `briefs.shared_at` is checked in the brand-facing SELECT policies on `briefs`, `brief_creators`, *and* `deliverables` — a brand's own session returns nothing for an unshared brief anywhere, the same "RLS is the actual boundary" principle this schema has used since creators/brands were first split into their own accounts. `BrandShortlist`/`getBrandDashboard` needed no new filtering logic as a result.
- **The new journey columns are admin-only writes by construction, not just by convention.** `guard_brief_creator_reassignment` (existing trigger, extended) now blocks a brand's own session from touching any of `commercial_rate`, `mou_sent_at`, `shipping_status`, `completed_at`, etc. — only `decision` is theirs. Same defense-in-depth reasoning `guard_deliverable_transition` already applies to lock a brand down to `status`/`feedback` and nothing else on a deliverable.
- **Every externally-happening stage (commercials, MOU, shipping, finalized) is a single "record now" action, not a form admin fills out to drive a workflow.** The platform doesn't send the MOU or ship the product — admin does that outside the app and comes back to stamp that it happened, optionally with a pasted link (`mou_link`, `shipping_tracking`) — same "links, not uploads" rule this app has followed everywhere else (sample links, deliverable videos).
- **`deriveJourneyStage()` is a pure function, not a stored column** — one human-readable "where is this creator right now," walked backwards from `completed_at` down to `shortlisted`, computed fresh from `decision` + the journey timestamps + the existing deliverable status every time it's rendered. Used for the compact stage badge in admin's `CreatorJourney` and the brand's own read-only view of the same thing, so both sides read from one definition of what each stage means.
- **Admin nav split into "Creator management" (Applications/Approved/Rejected) and "Campaigns" (Brands/Briefs/Approvals)** — these were one flat list mixing "review a new applicant" with "run an active campaign." `DashboardShell` gained optional grouped-nav support (`NavGroup[]` alongside the existing flat `NavItem[]`), additive so creator/brand portals needed no changes.
- **New flat "Briefs" page (`/admin/briefs`)** lists every brief across every brand, not just per-brand — admin no longer has to open each brand to see what's active anywhere.
- **Brief/brand progress badges now count `completed_at`, not video-approval, as "done."** Video approval used to be the proxy for "this creator's finished" before there was anything after it in the model; now completion is admin's own explicit mark once the real journey (MOU, shipping, etc.) is actually through.
- **`BrandForm`'s status control became an explicit Archive/Reactivate button pair** instead of a bare active/inactive `<select>` — same underlying `brand_status` enum, just an intent-revealing action instead of a generic dropdown, matching "Create / Edit / View / Archive" as the brand-management vocabulary.

### 2026-09-09: Admin IA restructure — Dashboard, unified All Creators, a real Action Required queue, compact per-creator checklist

**A follow-up pass on the same day, requested with an explicit "inspect first, then implement" brief.** Given as A–H (architecture summary, workflow, problems, IA, DB changes, routes, components, order) before any code — answered in full in that shape before touching anything, then built exactly what was approved. Zero new migrations: everything here reads the data model from the redesign above differently, it doesn't add to it — worth calling out on its own, since it's easy to assume any admin-facing redesign needs a schema pass.

- **Nav**: `Dashboard` (new landing page) → `Creators` (`Applications`, `All Creators`) → `Campaigns` (`Brands`, `Briefs`) → `Action Required` → `Settings`, all top-level items and groups now able to sit side by side — `DashboardShell`'s nav prop went from `NavItem[] | NavGroup[]` (all-or-nothing) to `NavEntry[]` (`NavItem | NavGroup`, mixed), since Dashboard/Action Required/Settings needed to sit outside any group while Creators/Campaigns still needed theirs.
- **"All Creators" replaces two separate pages (Approved, Rejected) with one filterable list** (`AllCreators.tsx`) — same `getCreatorQueue()` data both old pages already read, just one status filter added next to the existing category filter instead of splitting the data across two routes. The old `/admin/creators/approved` and `/admin/creators/archived` pages and their components are untouched and still reachable directly; only the nav link changed.
- **"Action Required" replaces "Approvals" with a queue spanning the whole campaign lifecycle, not just script/video.** The old queue only ever showed deliverables in `pending_admin`. `getActionRequiredItems()` (`lib/data/brief.ts` — deliberately not `lib/data/admin.ts` as first sketched, since `brief.ts` already imports from `admin.ts` and the reverse would be circular) unions four buckets in one batched enrichment pass: script/video pending admin review (reused from the old queue verbatim), a shortlist decision still pending on a brief that's already been shared with the brand, an MOU sent but not yet received, and a finalized creator whose product hasn't shipped. Verified the PostgREST embedded-resource-filter syntax (`briefs!inner(shared_at)` + `.not('briefs.shared_at', 'is', null)`) directly against the live database before trusting it in code — it errored exactly as expected on the not-yet-run migration's missing column, confirming the query shape itself is correct.
- **The per-creator progress indicator changed from one collapsed sentence to a compact checklist row** — `Brand Approved ✓ Commercial ✓ MOU ✓ Finalized ✓ Shipping ✓ Script ✓ Video →`, matching the example given directly. `deriveJourneyStage()` (one sentence) stays and is still used by the brand's own read-only view and `Action Required`'s row detail, where a sentence is the right amount of information; `deriveChecklist()` (new, same file, same input shape) is the seven-step version for admin's own at-a-glance card header. Both are pure functions over the same `ShortlistEntry` — two presentations of one source of truth, not two models of what "done" means.
- **New `BriefOverview.tsx`** sits above the existing Brief details/Shortlist/Creator journey cards: campaign status (shared or not), overall progress (accepted creators who've hit `completed_at`), a pending-actions count, and the single oldest pending item as "next action" — this brief's own slice of `getActionRequiredItems()`, filtered by `briefId` in the page rather than a separate parameterized query, since the full list is already cheap to fetch at this scale.
- **Settings is intentionally close to empty.** Nothing in the request defined what admin settings should contain, and inventing content risked building the wrong thing — the nav entry and page exist (so nothing 404s) with just session info; real content is a separate, future decision when there's an actual setting to put there.
- **Still explicitly out of scope, called out rather than silently assumed**: real revision *content* history (deliverables still overwrite on resubmission — the revision counter and status timestamps are what's shown, not stored diffs of prior script/video content) and file upload of any kind (script/video stay link-based, the same rule this app has followed everywhere since sample links) — both read directly from the brief's own "don't build file-sharing systems unless already supported" instruction rather than being independently decided.

### 2026-09-12: Landing page animations removed outright, not throttled further

**Reported still laggy after an earlier pass that throttled (but kept) several perpetual loops.** That pass fixed the cursor follower and the hover-follow card by removing them, but kept the whole-page scroll-skew and the word-highlight effect alive in a cheaper form — both still ran every frame while active, just not forever. Apparently not enough: the page still hung. Given explicit sign-off to remove rather than keep tuning, three more things came out entirely instead of getting a fourth round of throttling:

- **The grain-texture overlay is gone.** `position: fixed; inset: -50%` (a layer twice the viewport in both dimensions) painted with an inline SVG `feTurbulence` filter, animating forever via a 6-step CSS keyframe. This hadn't been identified in the earlier pass — easy to miss since it's pure CSS, not a JS loop — but a fixed, oversized layer backed by an SVG filter that never stops animating is exactly the kind of thing that taxes paint/composite continuously regardless of scroll or interaction. Likely the dominant cost once the JS loops were already handled.
- **The whole-page scroll-skew is gone**, not just throttled. It only ran while actively scrolling and stopped on settle, but that still meant real work (a transform on the entire page subtree) every couple of frames during any scroll.
- **`LandingStatement`'s word-by-word highlight is gone**, replaced with the same text rendered statically (last four words keep their accent color, no animation). It was already scoped to only run near the viewport via `IntersectionObserver`, but it still ran a `getBoundingClientRect()` every frame while in view — apparently still enough to matter stacked with everything else.
- **The hero tile strip's permanent `blur(3px)` filter is removed** (kept `saturate(0.5)` for the same muted look) — 20 tiles, each individually filtered, continuously re-rasterized under an infinite 48s drift transform. The drift animation itself stays; pure `transform` is cheap and GPU-compositable, `filter` on a moving element is not. Hover-triggered blur on the strip is untouched — that's a bounded, interaction-scoped cost, not a background one.
- **What's left running continuously on this page: nothing.** Every remaining animation is either a plain CSS hover/transition (zero cost until interacted with) or the tile drift (transform-only, cheap). No perpetual `requestAnimationFrame` loop of any kind remains on the home page.

### 2026-09-14: Script/video direction reversed — admin shares the script, brand reviews neither

**The tri-party system built in the 2026-09-07/09-09 entries above was built backwards.** Explicit correction: creators never write or submit a script — admin writes one and shares it with the creator, who shoots a video against that script plus the product they were shipped, and submits only the video. Admin alone reviews the video; feedback drives revision rounds, approval leads to payout. Nothing in the corrected description has the brand reviewing either one, so the brand's half of the old review loop is removed too, not just the script-authorship direction.

- **`deliverables` keeps its shape, only who-writes-what changes (migration `0016`).** Same table, same `revision`/`feedback`/`rejected_by` columns, same resubmission bookkeeping in `guard_deliverable_transition` — a script row is now admin/service-role-only to insert or update (covered by the existing "admins manage deliverables" policy, no new grant needed) and is written straight to `status = 'approved'` since there's nothing to review; sharing it *is* the action. A creator may only ever insert/update a `type = 'video'` row, gated on a script already existing for that brief (`creator_has_script()`, replacing `creator_has_approved_script()` — existence, not an approval state, is the bar now).
- **The brand's deliverable-decision policy and its branch in `guard_deliverable_transition` are dropped outright**, not just unused — `submitDeliverableDecision` (brand-portal action) and the decide buttons in the brand's `DeliverableReview` are gone. `pending_brand` and `rejected_by = 'brand'` are left in their enums as unreachable rather than migrated away — dropping enum values is its own hazard for no real benefit here, and every place that still switches over `Deliverable['status']` handles the value for type-completeness, not because it can occur.
- **Brand visibility is kept, brand *decision* is not.** The brand still sees a read-only script/video status once admin clears it past `pending_admin` (same RLS policy as before) — `components/brand/DeliverableReview.tsx` became a pure display, no actions. This wasn't explicitly asked for either way; kept on the judgment that removing a brand's ability to *act* is what the correction actually describes, not removing their visibility into a campaign they're paying for.
- **New `ScriptShare.tsx` (admin) / `ScriptView.tsx` (creator)** replace the script half of the old shared `DeliverableSection`/`DeliverableReview` pair — a plain write form for admin, a plain read-only block for the creator. `DeliverableSection.tsx` (creator) and `DeliverableReview.tsx` (admin) are now video-only and dropped their `type` prop entirely, since there's only one type left for either of them to handle.
- **`deriveJourneyStage`/`deriveChecklist` (`lib/journeyStage.ts`) now key script progress off existence, not `status === 'approved'`** — a script has no approval state anymore, so "has BCM shared one yet" is the only question.
- **Also removed in the same pass, unrelated to the schema change**: the roast-intro page (`components/roast/*`, the `roast-*` entries in `content/memes.ts`) that ran before `/become-a-creator/apply` — `/become-a-creator` now redirects straight to the application form.

### 2026-09-14: Creator login rebuilt around a password, not a magic link every time

**Explicit correction, same day as the entry above.** Every creator login used to mean requesting a fresh magic link and waiting on Supabase's built-in mailer (rate-limited, not production-grade — see the 2026-09-09 entries). Asked for the standard shape instead: password login by default, a mandatory one-time "create a password" step right after signup, password changed from Settings (not "again and again"), and a real forgot-password email flow — "like Insta, Twitter, etc."

- **`creators.password_set_at` (migration `0017`) is the one new column** — nullable timestamp, stamped by `setCreatorPassword()` (`app/actions/creator-settings.ts`) every time a creator successfully sets or changes their password. Every creator-facing page (`dashboard`, `briefs`, `profile`, `payouts`, `settings`) redirects to `/creator/create-password` first if it's null — the same repeated per-page guard pattern already used for `status !== 'approved'`, just checked one line earlier so it wins first.
- **`submitApplication` is unchanged** — it already signed a new applicant in directly without an email round-trip (minting and burning a magic-link token server-side, purely to establish a session with no inbox visit). `RegisterWizard` just sends them to `/creator/create-password` afterward instead of straight to the dashboard, so the very first thing a new creator does is set a password.
- **`sendMagicLink` is gone, replaced by two narrower actions in `app/actions/auth.ts`**: `loginWithPassword` (plain `signInWithPassword`, called directly from `LoginForm`'s click handler rather than a `<form action>`, since it needs to `router.push()` on success — the same redirect-inside-a-server-action gotcha this session has hit before) and `sendPasswordResetLink` (`resetPasswordForEmail`, the only email-triggered auth link left in the app). `/auth/callback/route.ts` needed zero changes — its `code` branch already just exchanges a PKCE code for a session regardless of what the original email was for, so a recovery link round-trips through it exactly like the old magic link did, just landing on `/creator/reset-password` (via `next=`) instead of the dashboard.
- **One shared `PasswordForm` component** backs both `/creator/create-password` and `/creator/reset-password` — same operation (`setCreatorPassword`), different copy around it. `/creator/forgot-password` (email-only, public, not gated by middleware) is the third new page, sending a recovery link via `ForgotPasswordForm`.
- **Real consequence for every creator who already existed before this shipped**: none of them have ever set a password, so `password_set_at` is null for all of them — their next visit will fail a plain password login and has to go through "Forgot password?" once to set one, same as anyone who'd normally forgotten a password. This isn't a bug, it's the direct result of switching the login credential out from under accounts that only ever had a magic link — worth knowing before wondering why an existing approved creator suddenly can't log in.
- **`window.confirm()` on deactivate replaced with a real dialog.** New `components/shared/ConfirmDialog.tsx` (title, warning copy, cancel/confirm, Escape-to-cancel, danger styling) — generic enough to reuse anywhere else a destructive creator/brand-facing action needs an explicit "are you sure," not deactivation-specific.
