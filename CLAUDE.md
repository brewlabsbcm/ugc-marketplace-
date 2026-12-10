# BCN (blackcoffee network)

Next.js 15 App Router, React 19, TypeScript, Supabase (Postgres, Auth, Storage, RLS), Resend, Cloudflare Stream, Vercel. Four surfaces: the public landing pages, and three panels (Admin, Creator, Brand). Brand accounts are created from Admin only.

Where things are decided, in this order:

1. `docs/BCN_PROTOTYPE_PROMPT.md`: flows, roles, money, edge cases.
2. `docs/BCN_DESIGN_DIRECTION_PROMPT.md`, `docs/prototypes/`, `docs/DESIGN-cal.md`: look, feel, motion.
3. `docs/DESIGN_GUIDE.md`: the rules those become in code.
4. `docs/wireframes/` (screens before the redesign) and `docs/_legacy/prototypes/`: history, not instructions.

Existing code and docs describe what was done, not what is right. Verify from code. If something cannot be verified, say "Not verified".

## Never

- Connect to, migrate, reset or read the live Supabase project or production environment variables. `.env.local` may point at production: do not read its values. Staging keys live in `.env.staging.local` and only then may migrations be applied and flows tested.
- Push to or merge into `main`. Work on a branch and open a PR.
- Print secret values in chat, logs, commits or documents.
- Edit an old migration. New changes are new files in `supabase/migrations/`, safe to run twice, with how to reverse them in the header.
- Change the landing pages (`components/home/*`, `app/page.tsx`, `for-brands`, `become-a-creator` shell, legal pages) when working on panels.

## Panels

- Roles: Super Admin, Finance + HR, Executor (`lib/permissions.ts`). Staff exist only as rows in `staff_accounts`; no env-var passwords.
- Every state change checks, on the server and in the database, who may do it and what must have happened first. Pure rules live in `lib/domain/` (money, offers, ownership, schedule, journey) and have tests; actions call them; migrations mirror them.
- The most BCN can pay a creator (`brief_limits`) is never sent to a creator or brand page. Brands never see money. Banks and PAN are Super Admin and Finance + HR only, and are stored encrypted (`PAYOUT_ENCRYPTION_KEY` is required; saving fails without it).
- Every state change tells the people who need to know (email and the To-do). Admin's first screen is To-do, titled for the person, not a home page.
- Max two rounds of changes on a video. Brands comment; BCN approves. Offers last 48 hours.

## Interface

- shadcn/ui for every control it provides (`components/ui/`). Do not hand-build what shadcn has.
- Icons are Radix Icons only, sparingly: `components/ui/icons.tsx` for panels. The public pages keep their original drawings in `components/shared/glyphs.tsx` so they do not change.
- Toasts: `lib/toast.ts` (sileo). Do not add another toast library.
- All colour, type and spacing tokens are in `styles/tokens.css`. Panel tokens are scoped to `[data-panel]`; light is default, dark is `html[data-theme='dark']`. Accent `#f2802e` is a fill with dark text; accent text is `#a84a07` light and `#f59a58` dark.
- Inter, one token. No serif titles in panels. No emojis, no em dashes, no dashed borders. Languages in their own script.
- Motion uses transform and opacity only and respects reduced motion. Skeletons for loading, paginated lists, no layout shift.

## Checks before a change is done

```
npx tsc --noEmit
npx vitest run
node scripts/check-contrast.cjs
```

Build without touching real services (dummy values override `.env.local`):

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy SUPABASE_SERVICE_ROLE_KEY=dummy \
ADMIN_SESSION_SECRET=$(node -p "'x'.repeat(40)") PAYOUT_ENCRYPTION_KEY=dummy RESEND_API_KEY=dummy \
INSTAGRAM_APP_SECRET=dummy INSTAGRAM_APP_ID=dummy NEXT_PUBLIC_SITE_URL=http://localhost:3000 npx next build
```

Database rules are checked locally in an in-memory Postgres (`scripts/db-rules/README.md`). That is not staging and not production.

## Working records

`docs/BUILD_DECISIONS.md` (choices made without stopping), `docs/DELETIONS.md` (every removal), `docs/BUILD_REPORT.md` (only what is still open: going live, testing, known limits; remove items as they are done).
