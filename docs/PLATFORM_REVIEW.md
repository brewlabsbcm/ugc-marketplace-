# Platform review, 13 November 2026

A full pass over the platform before the new production launch: every screen for each of the three users, the code, the database, Instagram, and what it takes to run at scale. Each item says what it is today, what to do, and how much work it is (S: hours, M: a day or two, L: a week or more).

Fixed in this round are marked **Done**.

---

## 1. Brands

A brand's job: send a brief, see who BCN picked, sign off scripts and videos, receive the files.

**Their screens today**

| Screen | What it loads | Verdict |
|---|---|---|
| Home | Every brief with its whole shortlist, every approval | Loads far more than it shows (four counts and a list). Make it read counts and the latest five briefs. **M** |
| Briefs | Every brief, every creator on each, messages, files, all on one long page; a brief "opens" by scrolling to it | The biggest usability problem for brands. Give each brief its own page (`/brand/briefs/[id]`) with tabs: Overview, Creators, Approvals, Files, Messages. **L** |
| New brief | One long form | Good. Now multi-select dropdowns, a saved draft, toasts. **Done** |
| Approvals | Every approval | Fine at today's size; page it at 50. **S** |
| Settings | Password, turn off account | Fine. |

**What brands can't do but should**

- **Download their finished videos in one place.** Today the final video is a link inside a creator's card. A "Videos" page (every approved video, filter by brief, download, usage-rights note) is what a brand actually comes back for. **M**
- **Invite their colleagues.** One login per brand today; agencies and marketing teams share passwords. Add brand members (owner and member roles). **L**
- **See a campaign summary**: creators, videos delivered vs. due, dates. **M**
- **Pay or see invoices from BCN.** Out of the platform today. Even a list of invoices BCN uploads is enough for now. **M**

**Kept as you asked:** BCN adding a brand from admin. It no longer asks for an "initial password": the brand gets an email link to set their own, and the browser can't fill in your admin login any more. **Done**

---

## 2. Creators

A creator's job: get on the roster, find work, sign, shoot, get paid.

**Their screens today**

| Screen | What it loads | Verdict |
|---|---|---|
| Apply | Four steps plus a review page; lists from the database | Rebuilt: about you, what you make (genre and languages merged), setup, your work, review cards with Edit, a clear "what happens next" page. Country code on the phone. No placeholders. **Done** |
| Waiting | Status while in review | Fine. |
| Agreement | Full agreement | Fine. Consider a two-line summary above the full text. **S** |
| Home | Every campaign and every open brief | Good: leads with the one next step. |
| Find work | Open briefs | Good. Add filters (category, pay, platform) once there are more than ten. **S** |
| My campaigns | Every campaign as a long card: agreement, script, every video, shipping, earnings, messages | Same problem as brands: too much on one page once a creator has three campaigns. Give each campaign its own page with the steps as a checklist. **L** |
| Profile | Three tabs | **Done** |
| Account | Password, close account | Fine. |

**What creators can't do but should**

- **Send their invoice.** The site promises payment "within 15 days of your invoice", but there is nowhere to send one; BCN collects them outside. Add invoice upload on the campaign (or generate the invoice for them from their bank details and the agreed rate). **M**
- **See all their earnings**: paid, due, per campaign. **S**
- **Verified Instagram.** See section 5. **M**
- **Get notified on WhatsApp**, not just email: creators live there. Meta's WhatsApp Business API, sent from the same places emails are sent. **M**

---

## 3. BCN admin

Admin's job: review applicants, run every campaign, keep brands and creators moving, pay people.

**What works:** Inbox (everything waiting on BCN, ranked), the campaign sheet, System health, Lists, creator messages, filters that survive Back. **Done this round:** the dashboard counts in the database instead of loading every creator; the Brands page asks Supabase once instead of once per brand.

**What to change**

- **The brief page loads every creator on the roster** (for "add to shortlist") on every visit. Load them only when Add is opened, and search on the server. **M**
- **The Inbox loads every video ever submitted** to work out what's waiting. Move it to database views that return only open items. **M**
- **Creators › All** loads the whole roster into the browser and filters there. Fine at 100, slow at 5,000. Page it and filter in the database. **M**
- **Bulk actions**: approve several applicants, move several creators to the next step, export payments due as a sheet for the bank. **M**
- **Finance view**: what's owed to creators, what's billed to brands, margin per campaign. The data is already there (creator pay, brand budget). **M**
- **Team roles**: today it's owner or team. When BCN grows, add a role per job (casting, operations, finance) with only the screens they need. **M**

**Does everyone have the powers they need?** Admin: nearly all, missing bulk work and finance. Brands: missing videos library, colleagues, invoices. Creators: missing invoice, earnings, verified profile. Nothing a user should not be able to do is open to them (see section 4).

---

## 4. Database

**Security (good):**
- Row-level security is on for every table. System health now proves it live: it reads every private table as a visitor and fails if anything comes back.
- Bank and PAN numbers are encrypted in the app before they're stored.
- Creators who leave or are rejected lose their login. **Done**
- No public email lookup. **Done**

**Security (to do):**
- **The service role key is used in 56 files.** RULES.md says two. It's server-only and every use checks the session first, but each one is a place a missing check bypasses RLS. Move admin reads into a small set of functions that take the checked session as an argument, so a forgotten check can't compile. **L**
- ~~Moving admins to Supabase Auth.~~ **Decided 14 Nov: not doing this.** One login page for everyone, and the team keep their current sign-in.
- Turn on **leaked-password protection** and **MFA** for brand logins in Supabase Auth settings. **S**

**Efficiency:**
- **Missing indexes** on the lookups every page makes (brand by login, briefs by brand, a creator's campaigns, videos waiting for review, approvals). Written as migration **0054**. **Done (needs running)**
- **74 RLS checks call `auth.uid()` per row.** Supabase's own advice is `(select auth.uid())`, evaluated once per query: same security, much faster on big tables. One migration rewriting the policies. **M**
- Several pages load whole tables to count or filter in code. Replace with views and `count` queries (section 3). **M**
- Rate limiting writes a row per attempt to Postgres. Fine now; at scale, move it to Upstash Redis (already supported, just set the two env vars). **S**

---

## 5. Instagram: verifying the handle and pulling live followers

**What's possible, officially:**

1. **Look up any professional account by username** (Business Discovery). With BCN's own Instagram professional account connected to a Meta app, the platform can read another Business or Creator account's follower count, post count, bio, profile picture, website, and recent posts with likes and comments. It only works for Business and Creator accounts; a personal account returns nothing. Developers have reported the follower count occasionally coming back empty, so treat it as a check, not the only source. ([Meta: Business Discovery](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery))
2. **Let the creator connect their Instagram** (Instagram API with Instagram Login). The creator taps "Connect Instagram" and approves. That proves they own the handle, and gives their followers, reach and views per post, and audience by age, gender, city and country (accounts over 100 followers). ([Meta: account insights](https://developers.facebook.com/docs/instagram-platform/api-reference/instagram-user/insights), [Meta: insights with Instagram Login](https://developers.facebook.com/blog/post/2025/03/24/user-and-media-insights-on-instagram-api-with-instagram-login/))

**Recommendation:** use both. On the application, look the handle up as they type (Business Discovery) and fill in followers automatically, with a "not a professional account" hint if it can't be found. After approval, ask creators to connect Instagram once: BCN gets verified audience data that brands pay a premium for, and refreshes it weekly. Needs a Meta developer app and Meta's app review (a few weeks), so start that now. Scraping is against Instagram's terms and breaks often; don't.

**Effort:** Meta app and review, **M** (mostly waiting); lookup on the form, **S**; connect flow and weekly refresh, **M**.

---

## 6. The code

**Modular?** Mostly. Pages are thin, data reads are in `lib/data`, actions in `app/actions`, validation in `lib/schemas` shared by form and server. This round added one shell for all portals, one place for session checks, one email layout, one toast helper, one multi-select.

**Hotspots to split:**

| File | Size | Do |
|---|---|---|
| `components/admin/CreatorJourney.tsx` | 1,267 lines | One file per step (agreement, shipping, video, payment). |
| `app/actions/brief.ts` | 959 lines | Split by area: request review, shortlist, messages, scripts. |
| `components/admin/admin.module.css` | 2,100 lines | One stylesheet per component. |
| `lib/database.types.ts` | hand-edited | Regenerate with `npm run types:db` against the new production project. |

**Optimised?** Now much more than before (sessions checked locally and once per request, email and Slack after the response, no duplicate refreshes, persistent layouts, loading skeletons, functions next to the database). What's left is the whole-table reads in section 3 and the policy rewrite in section 4.

**Tests:** 151 unit tests, plus `docs/QA_TEST_CASES.md` for toasts and errors. Missing: automated end-to-end tests of the three journeys (apply to paid) running on every pull request against a staging database. **M**

**Project folder (Done):** removed stray screenshots, demo seed files, six unused animation components and an unused Supabase client; moved old reports to `docs/archive`; wrote a real README.

---

## 7. Launching on a new production database

The plan you described (build the new platform, create a production database, go live, then move the domain) is the right order. Steps:

1. **New Supabase project in Mumbai** (ap-south-1), on a paid plan with daily backups and point-in-time recovery.
2. **Run every migration** (0001 to 0054) in order, then `npm run types:db`.
3. **Copy the live data**: dump and restore the database, including the `auth` schema so everyone's password still works, and copy the Storage buckets (agreements, references).
4. **Auth settings**: SMTP through Resend, sign-ups off, redirect URLs for the new domain, leaked-password protection on.
5. **Vercel**: a new environment with the new keys; set the region to Mumbai (`bom1` in `vercel.json`) since the database will be there too.
6. **Staging**: keep the old project, or a second new one, as staging. Local development stops writing to production.
7. **Rehearse**: run the copy once to staging, walk every journey with the test logins (docs/QA_TEST_CASES.md), time it.
8. **Cut over**: announce a short window, freeze writes, final copy, switch the domain, check System health is all green.

Everyone is logged out once (new project, new signing keys). Users keep their passwords.

---

## 8. Ready for scale?

| Area | Today | For thousands of creators and hundreds of brands |
|---|---|---|
| Hosting | Vercel functions, now beside the database | Fine. |
| Database | Small, a few heavy reads | Indexes (0054), policy rewrite, views for counts, paging. |
| Background work | After the response, in the same function | Bulk emails (inviting 500 creators) need a queue (Upstash QStash or Inngest) so they retry and don't time out. |
| Files | Supabase Storage, links in emails | Fine; add size limits and virus scanning before brands upload at volume. |
| Monitoring | System health page and the error log | Add Sentry (errors with stack traces) and an uptime check that alerts Slack. |
| Rate limits | Postgres counter | Upstash Redis. |

---

## 9. Copy

Done this round: one product name, no em dashes or emoji, every error says what happened and what to do, empty states give a next step, admin adding a brand no longer says "initial password". Still to do:
- The **privacy policy and terms** describe things the site doesn't do (YouTube and Instagram API access, Google Analytics, Meta Pixel, Aadhaar). They need rewriting with a lawyer before launch.
- The **landing page** promises ("usually 48 hours", "paid within 15 days") are now shown on the apply and login pages too. Make sure the team can keep them.

---

## 10. Ideas that would set BCN apart

1. **Verified creator profiles** (section 5): real audience age, gender and cities from Instagram, refreshed weekly. Brands stop guessing; BCN can price on it.
2. **A shareable shortlist page for brands**: BCN picks five creators, the brand opens one link (no login) with each creator's best videos and audience, and taps yes or no. Faster than any deck.
3. **The video library as the product brands keep**: every approved video, tagged by product, platform and creator, with usage rights and expiry dates. Remind brands before rights expire; that's a renewal sale.
4. **Performance back from the brand**: after a video runs as an ad, the brand enters (or connects) spend and results. BCN learns which creators sell, and casting gets better with every campaign. No other UGC agency in India has that loop.
5. **Creator tiers and auto-matching**: score each creator on delivery speed, revisions needed and brand ratings. BCN casts from the top tier first, and creators see what earns them more work.
6. **Instant brief pricing**: from format, creators and turnaround, show the brand an estimate as they fill in the brief, based on what BCN has charged before. Fewer back-and-forth emails.
7. **WhatsApp for creators**: every "your script is ready" and "you've been paid" on WhatsApp, where creators actually read them.
8. **Auto invoices and payouts**: generate the creator's invoice from the agreed rate and their bank details, batch payments to a bank export, and mark them paid in one go.

---

## Pending, in order

1. Run migrations **0053** and **0054** on the new production database (and staging).
2. Rewrite the privacy policy and terms (lawyer).
3. Per-brief page for brands, per-campaign page for creators.
4. Creator invoice upload and earnings page.
5. Instagram: Meta developer app and review now; lookup on the apply form next.
6. Server-side paging and views for Creators, Inbox, and the brief page's creator list.
7. Rewrite RLS policies to `(select auth.uid())`.
8. Brand video library and brand colleagues.
9. Bulk admin actions and the finance view.
10. Sentry, uptime alerts, a job queue for bulk email.
11. End-to-end tests on every pull request against staging.
12. Split the largest files (CreatorJourney, brief actions, admin stylesheet).
