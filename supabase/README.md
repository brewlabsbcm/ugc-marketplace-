# Supabase setup

Everything in the app is written and typechecked against this schema. What is
left is creating the project and running the two migrations.

## 1. Create the project

Create a Supabase project, then copy `.env.example` to `.env.local` and fill in
the three values from **Project Settings → API**:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

`NEXT_PUBLIC_SUPABASE_URL` is the **base** project URL, `https://yourref.supabase.co`.
Supabase's dashboard also shows a `/rest/v1/` endpoint; pasting that one here makes
every request 404, because supabase-js appends its own paths.

`.env.local` is gitignored. The service role key bypasses RLS, so it never gets
a `NEXT_PUBLIC_` prefix and never reaches the browser. If it is ever pasted
somewhere it should not be, rotate it in Project Settings -> API rather than
hoping it was not read.

## 2. Run the migrations

In the Supabase dashboard, open **SQL Editor** and run these in order:

1. `migrations/0001_init.sql`, tables, constraints, triggers, RLS policies
2. `migrations/0002_seed_option_lists.sql`, categories and content styles
3. `migrations/0003_social_follower_count.sql`, follower count on a social profile
4. `migrations/0004_admin_review_via_service_role.sql`, lets the admin service-role client set `creators.status` — required for Approve/Reject to work at all post admin-auth-rebuild, see the migration file's own comment
5. `migrations/0005_briefs.sql` — superseded by `0008` below, listed here only because `0006`/`0007` were written against it and history isn't rewritten
6. `migrations/0006_creator_categories.sql`, the `creator_categories` join table behind admin's multi-category editing — seeds itself from every creator's existing `category_id` so nothing starts uncategorized
7. `migrations/0007_brief_sharing.sql` — also superseded by `0008`
8. `migrations/0008_brands.sql` — **destructive**: drops the old `briefs`/`brief_creators` (the share-link version from `0005`–`0007`) entirely, replacing them with `brands` (the account) plus a rebuilt `briefs`/`brief_creators` (title, message, and a shortlist scoped to a `brand_id`). See the 2026-09-01 entry in `DECISIONS.md` for why. Back up anything in the old `briefs` you care about before running this — there's no undo.
9. `migrations/0009_deliverables.sql`, the `deliverables` table behind the tri-party script/video approval (creator → admin → brand, full revision loop) — also adds the first creator-facing RLS policies on `briefs`/`brief_creators`, since a creator now needs to see their own accepted briefs
10. `migrations/0010_fix_briefs_rls_recursion.sql` — superseded by `0012` below, listed here only for history
11. `migrations/0011_fix_deliverables_rls_recursion.sql` — superseded by `0012` below, listed here only for history
12. `migrations/0012_fix_deliverables_rls_recursion_2.sql`, the actual fix for both RLS recursion cycles hit testing `0009` live (one cross-table, between `briefs` and `brief_creators`; one self-referential, within `deliverables`' own insert policy) — written idempotently (`create or replace function`, `drop policy if exists`) so it's safe to run on top of any subset of `0010`/`0011` having applied, and is the only one of the three you actually need to run. See the 2026-09-07 entry in `DECISIONS.md`.
13. `migrations/0013_rate_band_optional.sql`, drops the `not null` constraint on `creators.rate_band` — "Rate per video" was removed from the creator application form, so new applications insert `null` there.
14. `migrations/0014_brief_sharing_and_creator_journey.sql` — the admin flow redesign: adds `briefs.shared_at` (the "Share with Brand" gate — every brand-facing SELECT policy on `briefs`/`brief_creators`/`deliverables` now also requires it) and the rest of the campaign lifecycle as flat nullable columns on `brief_creators` (commercials, MOU, finalized, shipping, completed). Also extends the existing `guard_brief_creator_reassignment` trigger so a brand's own session still can't write to any of the new journey columns — only `decision` is theirs. See the 2026-09-09 entry in `DECISIONS.md`.

Migrations `0015` to `0052` follow the same pattern: run each file in order. System health (Admin, Settings, System health) lists any that aren't applied.

**`migrations/0053_platform_overhaul.sql`** (2026-11-13) is additive and safe to run more than once: the `option_items` table (languages and equipment, editable in Admin, Settings, Lists), `creator_messages` (a thread between BCN and each creator on a campaign; the brand never sees it), and `creators.left_at`. The site works before it runs: the lists fall back to the built-in ones, creator messages say they aren't on yet, and System health shows it as not applied.

**`0054_indexes.sql`**: indexes for the lookups every page makes. **`0055_creator_instagram.sql`**: verified Instagram accounts (server-only table). **`0056_rls_auth_uid_once.sql`**: rewrites every live policy to check `auth.uid()` once per query instead of per row; same rules, faster. All three are additive and safe to run more than once.

**`updates/2026-11-14_go_live.sql`** is 0053 to 0056 in one file, in one transaction, for pasting into the SQL Editor in one go.

Re-running `0002` is safe. So is re-running `0012` (idempotent by design). `0001`, `0003`–`0011`, `0013`–`0014` are not: they create, alter, drop, or replace real objects without `IF EXISTS`/`OR REPLACE` guards.

## 6. Brands are real Supabase Auth accounts, not env-var credentials

Unlike admin (two hardcoded addresses, password hashes in env vars — see §4), a brand is dynamic and admin-created, so it uses the same infrastructure creators do: a real row in `auth.users`, created via the service-role client when admin creates the brand (`app/actions/brand.ts`), signing in with a password rather than a magic link. A Brief (title, message, a shortlist) belongs to one brand and has no publish step — it's visible in the brand's dashboard the moment admin creates it. RLS on `brands`/`briefs`/`brief_creators` (migration `0008`) is the actual boundary for what a brand can read and write — not `getAdminSession()`, which only gates the admin surface. No env vars needed for this feature either.

## 3. Wire Resend as the SMTP provider

Magic links are sent by Supabase over whatever SMTP is configured, and that is
Resend.

1. Create a Resend API key and verify the sending domain.
2. In Supabase, **Authentication → Emails → SMTP Settings**, enable custom SMTP:
   - Host `smtp.resend.com`, port `465`
   - Username `resend`
   - Password: the Resend API key
   - Sender: an address on the verified domain
3. **Authentication → URL Configuration**: add `http://localhost:3000/auth/callback`
   and the production equivalent to the redirect allow list.

### Fix the Magic Link email template

The default template links to `{{ .ConfirmationURL }}`, which routes through
Supabase's own hosted verify endpoint rather than this app's
`/auth/callback`. `app/auth/callback/route.ts` expects a `token_hash` query
param it can hand to `verifyOtp` itself — without the fix below, every magic
link bounces the creator straight back to the login page.

**Authentication → Emails → Templates → Magic Link**, replace the link with:

```html
<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Log In</a>
```

**The source editor for templates is locked until custom SMTP (above) is
configured.** With only the built-in mailer, you can't edit the template body
at all, so step 3 has to be done first even just to fix this.

### Getting in before SMTP is configured

Until step 3 is done, use **Authentication -> Users -> the row's menu ->
Send magic link**, or generate one and paste it into the browser. The link is
single use and expires in an hour.

## 4. Admin login

**Admin is a separate system from the rest of this file — it does not use
Supabase Auth, magic links, or the `admins` table below.** Two hardcoded
addresses (`dhruv@blackcoffee.media`, `nupur@blackcoffee.media`) sign in with
email + password, checked against scrypt hashes stored in env vars. See the
2026-08-21 entry in [`DECISIONS.md`](../docs/_legacy/DECISIONS.md) for why.

Set these in `.env.local` (and in Vercel's Environment Variables for any
deployed environment — `.env.local` never leaves your machine):

```
ADMIN_SESSION_SECRET=            # openssl rand -hex 32
ADMIN_DHRUV_PASSWORD_HASH=       # npm run admin:hash-password -- "the-password"
ADMIN_NUPUR_PASSWORD_HASH=       # same, per person
```

Nothing writes these automatically. Generate each hash locally, paste the
`salt:hash` output in — the plaintext password itself is never written
anywhere.

The `admins` table and `public.is_admin()` function still exist in the schema
from before this change (see migration `0001_init.sql`), but nothing on the
admin path reads them anymore — admin reads and writes go through the
service-role client (`lib/supabase/admin.ts`), gated by the session cookie
instead of RLS. They're harmless to leave in place.

## 5. Regenerate types after any schema change

```
npm run types:db
```

This overwrites `lib/database.types.ts` from the linked project. Every domain
type in `lib/types.ts` is an alias off that file, so a dropped column becomes a
compile error rather than a runtime surprise.

## What the policies actually enforce

**These `admins`-gated policies no longer apply to admin traffic.** Since the
2026-08-21 admin auth change, admin reads and writes use the service-role
client, which bypasses RLS entirely — the session cookie is what actually
gates them, not these policies. They still apply to any query made under a
creator's own (RLS-bound) session, which is why they're listed below as-is.

- **creators**: a creator reads and writes only the row whose `auth_user_id`
  matches their session. A trigger blocks them from touching `status`,
  `reviewed_at`, `reviewed_by` or `auth_user_id` under their own session.
- **creator_social_profiles**, **creator_sample_links**: same ownership rule,
  proven through a join back to `creators`.
- **creator_payout_details**: the owning creator and the service role, nobody
  else. Admins are deliberately absent from these policies. A trigger stops a
  creator marking their own details verified. The account and PAN numbers are
  masked to their last four digits before they leave the server, in
  `lib/data/creator.ts`.
- **admin_notes**: no creator-facing policy at all, so a creator cannot read
  these rows under any query, regardless of the admins-only policy above.
- **categories**, **content_styles**: world readable, because the application
  form is public.
- **brands**: a brand reads only its own row (`auth_user_id = auth.uid()`). Nothing writes to it under a brand's own session — admin sets name/contact/status, service role only.
- **briefs**: a brand reads only briefs whose `brand_id` is its own. Nothing writes to it under a brand's own session — admin creates and edits every brief.
- **brief_creators**: a brand reads and updates only the shortlist rows on its own briefs (joined `brief_creators` → `briefs` → `brands`), and a trigger (`brief_creators_guard`) blocks changing anything but `decision` even on a row it can see — it cannot reassign `brief_id`/`creator_id`, and cannot insert or delete rows at all. Only admin (service role) shortlists a creator to a brief in the first place.
