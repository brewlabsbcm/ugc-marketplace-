# Black Coffee Media UGC Network, Project Report

Last updated 2026-08-19, after the Phase 1 rebuild (Tasks 1 to 7). This document describes what exists today. Anything not yet built sits under Section 4, clearly marked. No aspirational language above that line.

## 1. Summary

A managed UGC creator network owned and operated by Black Coffee Media. BCM holds the creator roster, vets every applicant, and brings creators paid work directly.

BCM already manages roughly 100 creators in Google Sheets. This product moves that roster online.

Three surfaces:

- **Home**, the public front door
- **Creator**, apply, track application status, keep a profile and payout details current
- **Admin**, which is BCM, the operator that approves and rejects applications

Brands now hold real accounts, admin-created, one per brand — see Section 1. Work still reaches creators through BCM: brands don't discover, message, or transact with a creator directly. They review a shortlist BCM built for them and accept or reject each entry.

**This is still not a self-serve marketplace.** Public brief boards, creator-to-brand messaging, auto matching, and brand self checkout — a brand finding, contacting, or paying a creator without BCM in the loop — remain out of scope permanently unless this document says otherwise. Nothing about brand accounts changes that: BCM still decides who's on a brand's shortlist, and a creator never sees or hears from a brand directly through this product.

**Brand accounts, as of 2026-09-01, replacing the read-only share link from 2026-08-25/2026-08-31 (see all three DECISIONS.md entries).** Admin creates a brand (name, contact, an initial password) and shortlists approved creators to them. The brand signs in at `/brand/login` — a real Supabase Auth account, password-based, admin-provisioned only, no public signup — and sees their shortlist at `/brand/dashboard`: creator name, category, Instagram, and an Accept/Reject action per creator. That decision is a real write, scoped by RLS to the brand's own rows, visible in the admin dashboard immediately. Admin can override any decision, edit any brand's info, or delete a brand outright, at any time.

## 2. Phases

### Phase 1, current

A public shopfront and a working creator pipeline, on a real backend.

In scope: home page, become a creator narrative, application form, creator portal (status, profile, payout details), a minimal admin approval queue, and (added 2026-08-25, replaced 2026-09-01) a brand roster with real accounts, admin-managed shortlisting, and brand-side accept/reject — see Section 1.

Out of scope: brand self-signup, discover, creator-to-brand messaging, auto matching, casting workflow, payout processing, contracts, reports. Brand accounts exist now, but a brand only ever sees the shortlist BCM built for them — no browsing the roster, no contacting a creator, no seeing anything beyond their own shortlist.

### Phase 2, later

Full campaign and casting workflow, deliverable uploads and revision tracking, payout runs, reporting, brand self-signup. Brand accounts and shortlist accept/reject — originally slotted here — shipped in Phase 1 on 2026-09-01, scoped down to admin-provisioned accounts and a single shortlist view rather than the fuller campaign/casting system this phase still describes. The Phase 1 data model must not block the rest of this list, but no further Phase 2 code ships in Phase 1 without the same deliberate scoping treatment.

## 3. How It Works

1. **Creator applies** through `/become-a-creator` (narrative) into `/become-a-creator/apply` (the five step application).
2. **The record is created** with status `applied`. The creator is signed in and lands on the dashboard.
3. **Dashboard shows a waiting state** until BCM reviews.
4. **BCM moves the application** to `in_review`, then `approved` or `rejected`. Approved creators get the full dashboard. Rejected creators get a plain, respectful message.
5. **Approved creators add payout details** so BCM can pay them directly for work it brings them.

A separate onboarding path is needed for the roughly 100 creators BCM already manages. They must not be asked to fill in the application. This is not built yet, see Section 4.

## 4. Current State

### Done

The Phase 1 rebuild is complete. Every task in the brief has shipped, each on its own commit on `feat/phase-1-rebuild`.

| Task | What landed |
|---|---|
| 1 | Purge. Brand side, briefs, pitches, requests, discover, admin reports and all mock data deleted, roughly 5,500 lines |
| 2 | Supabase backend. Schema, RLS on every table, magic link auth, Zod schemas, Server Components, middleware |
| 3 | Entrance transition and coming soon home. Permanent hamburger header. Fonts on `next/font` |
| 4 | `/become-a-creator` spacing on a scale, reveals standardised, Lenis on the GSAP ticker |
| 5 | Application form rebuilt. Tile selectors, structured social profiles, native-script languages, two column layout |
| 6 | Creator portal. Full profile editor, and the payout details tab |
| 7 | Docs. This file, `SITEMAP.md`, `PAGE_CONTENT_MAP.md`, `DESIGN_GUIDE.md`, and `DECISIONS.md` |

Typecheck and production build pass on every one of those commits.

### Since the rebuild: admin auth replaced, multi-category, and a brand roster with real accounts

What shipped after Task 7 — see the dated entries in `DECISIONS.md` for the full why behind each:

- **Admin no longer signs in with a magic link or an `admins` table row** (2026-08-21). Email + password against two hardcoded addresses, env-var password hashes, a signed session cookie — none of it Supabase Auth. Setup is `supabase/README.md` §4.
- **Categories became admin-managed and many-to-many** (2026-08-26). A creator can carry more than one; admin edits them independently of what the creator originally applied under, from a full creator edit page that also covers name, contact, content styles, languages, rate band, and more.
- **Brands, with real accounts** (2026-08-25, replaced 2026-09-01). Admin creates a brand (name, contact, an initial password) and, separately, a Brief for that brand — a titled shortlist with a message. The brand signs in at `/brand/login` (Supabase Auth, password-based, admin-provisioned only) and sees every brief they have at `/brand/dashboard`, accepting or rejecting each shortlisted creator. That decision is a real write, RLS-scoped to the brand's own rows, visible to admin immediately — admin can override any decision or edit any brand/brief at any time. No email is sent by the app anywhere in this flow.
- **Tri-party script/video approval** (2026-09-07). Once a brand accepts a creator on a brief, the creator gets a new "Briefs" tab (`/creator/briefs`) to submit a script, then a video once the script clears. Every submission goes creator → admin → brand, in that order, every time — a rejection anywhere sends it back to the creator, and resubmitting restarts the sequence from admin rather than resuming from wherever it was rejected. A brand never sees a submission admin hasn't cleared yet; that's enforced by RLS, not just hidden in the UI.

### Setup checklist

All detail lives in `supabase/README.md`. In order:

1. Create the Supabase project, fill `.env.local` from `.env.example`
2. Run all nine migrations in `supabase/migrations/`, in order — `0001` through `0009`
3. Configure Resend as the SMTP provider, for creator magic-link email only — brand and admin passwords are set directly by admin, nothing in the app calls Resend for either
4. Set the two admin password env vars via `npm run admin:hash-password`

Skipping any migration means the corresponding feature 500s with a clear "table not found" error rather than silently misbehaving — Approve/Reject needs `0004`, multi-category editing needs `0006`, the brand roster needs `0008`, script/video approval needs `0009`.

### Not built

- Onboarding for BCM's existing roster: bulk import, and a claim flow so those creators are not asked to fill in the application.
- A UI for `admin_notes`. The table and its admin-only RLS exist; nothing writes to it.
- Portfolio video upload. See Section 8.

## 5. Data Model

Defined in `supabase/migrations/0001_init.sql`. All tables carry Row Level Security, and no table has a permissive default. A creator can read and write only their own rows, proven either by `auth_user_id` or by a join back to it.

| Table | Holds |
|---|---|
| `creators` | Identity, location, contact, category, content styles, languages, shoot setup, turnaround, rate band, bio, availability, status, review metadata |
| `creator_social_profiles` | One row per profile. Instagram mandatory, other platforms added by the creator. Never a joined string. |
| `creator_sample_links` | Up to three, optional |
| `creator_payout_details` | Bank or UPI, PAN, verification flag |
| `categories`, `content_styles` | Admin editable later, seeded now. Read from the database, never hardcoded in components. |
| `admin_notes` | Private to BCM. No creator-facing policy exists, so a creator cannot read these rows under any query |
| `admins` | Membership here is what makes an auth user BCM. Rows are added by hand; nothing in the app writes to it |

Application status: `applied`, `in_review`, `approved`, `rejected`.

`creator_payout_details` is the most sensitive table in the project. The owning creator and the service role only. **Admins are deliberately absent from its policies**, a trigger blocks a creator marking their own details verified, and the account and PAN numbers are masked to their last four digits in `lib/data/creator.ts` before they ever leave the server. Nothing logs them.

A trigger on `creators` also blocks a creator editing their own `status`, `reviewed_at` or `reviewed_by`, so only BCM moves an application through the pipeline.

## 6. Brand and Tone

Public copy reads as the standard, not an option among many: short, assertive headlines, one confident claim per section.

The creator application is the deliberate exception, playful and Hinglish throughout, because that is the register that gets a real creator to finish an application instead of bouncing.

Admin rejection copy is the hard boundary on that voice. Always plain and respectful, never a roast.

Every meme slot in the narrative flow (`components/shared/MemeSlot.tsx`, driven by `content/memes.ts`) ships with `src` empty, so each slot falls back to its typographic caption. That is a deliberate placeholder pending licensed assets.

The non negotiable UI rules that follow from this voice, no emojis, no em dashes, no dashed borders, no pill selectors, no raw hex or px, languages in their own script, live in [RULES.md](./RULES.md). They are constraints on future work rather than a description of the product, which is why they sit there and not here.

Accent colour: `#C4A370` on a dark, warm neutral canvas.

### Motion

A small shared motion library (`components/motion/*`) backs the expressive surfaces: a cursor repelling word for the waiting screen, a cursor fleeing button and a magnetic button for the application's closing ask, a clip path text wipe and character scramble reveal for the narrative screens, and a cursor following spotlight.

These are reserved for the narrative and waiting surfaces only. Everyday portal UI stays on plain reveals and CSS transitions. Every animation respects `prefers-reduced-motion`, nothing blocks interaction, and no scroll jacking.

## 7. Technical Approach

Next.js 14 (App Router), TypeScript, CSS Modules, GSAP. No CSS framework: a single token file drives colour, type, spacing and motion across every screen.

| Layer | Choice |
|---|---|
| Database | Supabase Postgres |
| Auth | Supabase Auth, email magic link. No passwords |
| Authorization | Row Level Security on every table, enforced in the database |
| Validation | Zod, shared between form and route handler |
| Forms | react-hook-form with the Zod resolver |
| Icons | lucide-react |
| Smooth scroll | Lenis, wired into the GSAP ticker, disabled under reduced motion |
| Email | Resend, wired in as Supabase's SMTP provider |
| API | Next.js Route Handlers and Server Actions. No separate server |
| Hosting | Vercel, preview deploy per pull request |

Every dependency in the project, and what it is for, is listed in [DECISIONS.md](./DECISIONS.md). The rule for adding one is in [RULES.md](./RULES.md).

---

Decisions, open and closed, are in [DECISIONS.md](./DECISIONS.md). Ownership and process are in [RULES.md](./RULES.md).
