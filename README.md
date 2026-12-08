# BCN (Blackcoffee Creator Network)

The platform behind BCN's managed UGC network. Creators apply and deliver videos, brands send briefs and approve work, and the BCN team runs everything in between.

Status: under audit on branch `audit/cleanup`. Read [docs/audit/00-summary.md](./docs/audit/00-summary.md) first. Nothing in `docs/_legacy/` is an instruction; it is history.

## Stack as built

Next.js 15 (App Router, server actions), React 19, TypeScript, CSS Modules, GSAP, Supabase (Postgres with row-level security, Auth, Storage), Zod, react-hook-form, Resend (email), Slack (team updates), Upstash (rate limit), Vercel. Cloudflare Stream is in the plan but is not in the code.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in; every variable is explained in the file
npm run dev                  # http://localhost:3000
```

Point `.env.local` at a development or staging Supabase project, never at production.

| Command | What it does |
|---|---|
| `npm run dev` | Local server with live reload |
| `npm run build` then `npm start` | Production build, as Vercel runs it |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run secrets:check` | Looks for keys in tracked files (also runs before every commit) |
| `npm run types:db` | Regenerates `lib/database.types.ts` from the linked Supabase project |
| `node scripts/test-accounts.mjs create <email>` | `[TEST]` owner, team admin, brand, creator and campaign on plus-addresses of `<email>`; `remove` deletes them |

Do not run `npm run dev` and `npm start` from the same folder at once: both write `.next`.

## Where things are

```
app/                 routes; (portal) folders hold each portal's pages under one layout
  actions/           server actions, one file per area
  api/               route handlers (webhooks, cron, agreements, Instagram)
components/
  shared/            shell, fields, MultiSelect, tables, toasts, errors
  admin/ brand/ creator/ home/
lib/
  auth/              who is signed in, sign-in messages
  admin/             admin session, roles, credentials
  data/              reads, one file per area
  health/            system health: journeys between users, live probes
  schemas/           Zod, shared by forms and actions
  emails/            every email, on one layout
  supabase/          server clients (user and service role)
supabase/migrations/ the schema, in order (see supabase/README.md)
scripts/             one-off and maintenance scripts
docs/                see below
```

## Docs

| Folder | What is in it |
|---|---|
| [docs/audit/](./docs/audit/) | The audit: summary, current state, security, code quality, database, open questions, fix plan, cleanup log, Word reports |
| [docs/flows/](./docs/flows/) | How a campaign moves from creation to closure, and who may do what |
| [docs/architecture/](./docs/architecture/) | Setup and integrations (go-live, Instagram) |
| [docs/product/](./docs/product/) | Product definition, written after the owner answers the open questions |
| [docs/security/](./docs/security/) | Security rules, written after the owner answers the open questions |
| [docs/_legacy/](./docs/_legacy/) | Old rules, decisions, PRD, sitemap and the six design prototypes. Evidence only, may not match the code |

[CLAUDE.md](./CLAUDE.md) holds the temporary rules for the audit and is replaced in the build run.
