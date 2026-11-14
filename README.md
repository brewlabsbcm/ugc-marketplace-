# blackcoffee network

The platform behind BCN's managed UGC network: creators apply and deliver work, brands send briefs and sign off videos, and the BCN team runs everything in between.

Next.js 15 (App Router, server actions) · Supabase (Postgres with row-level security, Auth, Storage) · Resend (email) · Slack (team updates) · Vercel.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in from Supabase, Resend and the admin secrets
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Local server with live reload |
| `npm run build` then `npm start` | Production build, as Vercel runs it |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run secrets:check` | Looks for keys in tracked files (also runs before every commit) |
| `node scripts/test-accounts.mjs create <email>` | `[TEST]` owner, team admin, brand, creator and campaign on plus-addresses of `<email>`; `remove` deletes them |

Don't run `npm run dev` and `npm start` from the same folder at once: both write `.next`, and the second breaks the first.

## Where things are

```
app/                 routes; (portal) folders hold each portal's pages under one layout
  actions/           server actions, one file per area
components/
  shared/            the design system: shell, fields, MultiSelect, tables, toasts, errors
  admin/ brand/ creator/ home/
lib/
  auth/              who is signed in (cached per request), sign-in messages
  data/              reads, one file per area
  health/            System health: journeys between users, live probes
  schemas/           Zod, shared by forms and actions
  emails/            every email, on one layout
supabase/migrations/ the schema, in order (see supabase/README.md)
scripts/             one-off and maintenance scripts
docs/                product PDFs; docs/archive holds earlier reports
prototype/           the 13 November audit and design prototype (open prototype/index.html)
```

## Read before changing anything

- [RULES.md](./RULES.md): what every change must follow.
- [DECISIONS.md](./DECISIONS.md): why things are the way they are, newest at the bottom.
- [DESIGN_GUIDE.md](./DESIGN_GUIDE.md): tokens and components.
- [SITEMAP.md](./SITEMAP.md): every route, and who can reach it.
- [supabase/README.md](./supabase/README.md): setting up a database and running migrations.
