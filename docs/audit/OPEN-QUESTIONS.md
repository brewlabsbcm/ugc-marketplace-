# Open questions

Every decision the audit found that is yours to make. Each has the evidence, the options and a recommendation. Nothing here has been decided or built. Answer by ID (for example "D1 a, D2 b, S1 c"). Where you say "as recommended", the recommendation is taken.

Order of urgency: S1 to S3 and B1 to B5 change what is built first in the fix plan (docs/audit/05-fix-plan.md). The rest can be answered in any order, but every one of them is needed before the build run starts its module.

Sections: A Product and flow, B Roles and access, C Money, D Security, E Database, F Process and hosting.

---

## A. Product and flow

### D1. Brand self-sign-up
Evidence: /brand/signup is live and linked from the login page (app/brand/signup/page.tsx, app/login/page.tsx:28, app/actions/brand-auth.ts:45; middleware.ts:31-36). You decided brand accounts come only from admin.
Options: (a) remove the route, the link and the action; (b) keep it, but only as an invite that admin approves first.
Recommendation: (a). The path is enquiry, then admin creates the brand (see D7).

### D3. Video storage
Evidence: "upload" is a pasted external link (app/actions/deliverable.ts:26,47). Cloudflare Stream is not in the code at all (grep, wiring-audit WR-04). Your stack list includes it.
Options: (a) keep links and remove Stream from the stack; (b) upload approved finals to Supabase Storage; (c) Cloudflare Stream for approved finals, links allowed for drafts.
Recommendation: (c) if brands need to download or whitelist from BCN; (a) only if you accept that a creator can change or delete a video after approval. Stream is a real build (direct upload, signed playback, webhook), so say now if it is in scope.

### D4. Usage rights
Evidence: no field exists anywhere. The agreement and terms depend on a "Mandate" that is not a feature (lib/agreement.ts:164-183, app/terms/page.tsx:150-212), and the landing page promises "usage rights agreed".
Options: (a) keep them offline; (b) fields on the brief, copied onto each offer and agreement: duration, paid ads, exclusivity, territory, whitelisting.
Recommendation: (b), as written in docs/flows/campaign-lifecycle.md P8.

### D5. Creator closes own account
Evidence: creator-settings.ts:63-82 closes with no check for agreed deals, open offers or invoices, and tells nobody.
Options: (a) allow always; (b) block while work is live and tell BCN.
Recommendation: (b).

### D6. Brand notifications
Evidence: the brand is not emailed when a video is approved, when BCN replies on a video, or when a campaign is paused, completed, reopened or a creator is dropped (wiring-audit WR-07).
Options: (a) none; (b) key events only; (c) everything.
Recommendation: (b): video approved, campaign paused, resumed, completed, cancelled or reopened, creator dropped.

### D7. Lead to brand
Evidence: components/admin/LeadsList.tsx:151-168 only changes status; staff retype everything into the brand form.
Options: (a) stay manual; (b) a "Create brand from this lead" button that prefills the form and links the lead.
Recommendation: (b).

### D12. Legacy screens
Evidence: /admin/briefs, /admin/briefs/requests, /admin/finance, /admin/action-required (redirect only), the agreements "invoice" kind, "Send to brand for approval" at any stage (gates nothing), two creator campaign pages (wiring-audit WR-18).
Options: (a) delete; (b) keep.
Recommendation: (a), after one real journey test, in the fix plan under panels.

### D13. Expired offers
Evidence: offers expire silently; a countered offer also expires if BCN is slow (WR-08).
Options: (a) silent; (b) email the creator; (c) email the creator and add a To do for BCN.
Recommendation: (c).

### D14. Creator rejection email
Evidence: the code deliberately sends nothing when a creator is rejected or put in review (app/actions/review.ts:41-42).
Options: (a) keep silent; (b) a short templated message.
Recommendation: (b) for rejection, silent for "in review". A creator who never hears back writes to support.

### D16. After a brand approves a creator
Evidence: the offer is not sent automatically; BCN has to send it (campaign.ts, To do `send_offer`).
Options: (a) manual; (b) send automatically with the fee BCN already set.
Recommendation: (b), with a To do if sending fails.

### D17. Brand settings
Evidence: brand settings is a password form only (your brand prototype has company details and email switches).
Options: (a) add company details and email switches; (b) keep password only.
Recommendation: (a), small: company name, billing details, which emails to receive. Your rule is that brands have little role, so keep it to that.

### D18. The admin To do list
Evidence: it is derived from the data each time (lib/inbox.ts); nothing is stored, so nothing has an owner or a "done by".
Options: (a) keep derived; (b) stored tasks with an owner and done-by.
Recommendation: (a) until executors exist (D2), then (b) because an executor needs "mine".

### L1. Revision limit
Evidence: a rejected video can be resubmitted without limit (revisions are kept, deliverable_revisions in 0043; no cap anywhere).
Options: (a) unlimited; (b) a limit per deal shown on the offer (for example two rounds) with BCN able to grant more.
Recommendation: (b), two rounds.

### L2. Late work and late payment alerts
Evidence: reminders go to creators only; nothing alerts BCN when work is late or an invoice has sat unpaid.
Options: (a) none; (b) To do alerts for BCN at 3 days overdue work and 15 days unpaid invoices.
Recommendation: (b), alerts only, no automatic penalty.

### L3. When creators are paid relative to the brand
Evidence: the code has no brand-side payment at all. Creators are paid against invoices after approval; whether BCN waits for the brand to pay it is not modelled (and "pay follows the deal", migration 0061).
Options: (a) BCN pays creators regardless of the brand; (b) record the brand's payment per campaign and allow holding creator payment until it arrives.
Recommendation: (a) for now, say so in the terms; (b) only if BCN carries the risk it cannot afford.

### L4. Creator cannot continue after agreeing
Evidence: no route; only an owner dropping them (campaign.ts:846).
Options: (a) message BCN only; (b) a button on the agreed deal that alerts an owner, who then drops with a settlement.
Recommendation: (b). The creator cannot drop themselves.

### L5. Brand cancels after agreement
Evidence: the database refuses to cancel once a creator agreed or invoiced (0060). There is no brand cancel and no rule for what is owed.
Options: (a) brand asks BCN, only BCN cancels; (b) a brand cancel button.
Recommendation: (a), and BCN writes its cancellation terms with its lawyer. The code can then record a settlement per creator (it already can).

### L6. Disputes (also called Q-DISPUTE)
Evidence: no prototype and no code.
Options: (a) handle on WhatsApp or email; (b) a "Raise an issue" action creating a BCN-only record that blocks completing the deal until closed.
Recommendation: (b), the minimal version in campaign-lifecycle.md P14.

### L7. Reopening a completed campaign
Evidence: reopen needs nothing and tells nobody (campaign.ts:273).
Options: (a) as now; (b) reason required, shown on the timeline, brand and creators emailed.
Recommendation: (b).

### L8. Does the brand approve videos?
Evidence: the code never lets a brand approve or reject; `pending_brand` and `rejected_by = 'brand'` are read in about 12 places and never set (CQ-04). Your rule: BCN decides creator approval; brands comment.
Options: (a) BCN approves, brand comments (as now), delete the dead states; (b) add a brand approval step after BCN.
Recommendation: (a).

### L9. The 15-day pay promise
Evidence: promised in copy (lib/nextStep.ts, offer.ts:224, landing). Not computed or enforced.
Options: (a) keep the promise and add the alert in L2; (b) soften the copy.
Recommendation: (a), because it is a selling point; do not leave it unmonitored.

---

## B. Roles and access

### D2. Admin roles
Evidence: two roles exist, owner and team (lib/admin/roles.ts:8). No finance role; any team member can record payments and return invoices (campaign.ts:905,931). No "executors see only their own work".
Options: (a) keep owner and team; (b) four roles: platform owner, business founder, HR with finance, executor, with executors limited to work where they are the owner (`owner_email`), and finance actions limited to owner, founder and HR.
Recommendation: (b). The matrix is in docs/flows/permissions-matrix.md.

### B1. How staff exist in the database
Evidence: staff live in env variables and `staff_accounts`; every admin write goes through the service role; audit columns are free text emails (db-audit section 7).
Options: (a) keep as is; (b) mirror staff in a table and pass an actor into the database so audit columns become real references and executor scoping can be enforced there; (c) move staff to Supabase Auth with a role claim and real RLS.
Recommendation: (b) now, (c) only if staff must work without the service key.

### B3. Brands and payment dates
Evidence: brands can still read "commercials agreed on", "payment completed on" and shipping tracking (db-audit).
Options: (a) allow; (b) never, and serve creators progress through a creator-only view.
Recommendation: (b), per your rule that brands never see commercials.

### B4. Account status in the database policies
Evidence: an inactive brand or a rejected creator is blocked by the app; the database policies do not check status, and a session token lasts up to an hour after deactivation.
Options: (a) check status in policies; (b) accept the one hour window and block at signup.
Recommendation: (a).

### S5. Who sees leads and their budgets
Evidence: code and comments disagree (server-audit).
Options: (a) all admins; (b) owners and founders see budgets, others see the rest.
Recommendation: (b).

### S9. The two built-in admin accounts
Evidence: two owner emails are in code and their hashes in env (lib/admin/credentials.ts:13-22).
Options: (a) leave and document rotation; (b) move into the database now.
Recommendation: (a) until a third owner is needed; B1 handles it if you pick (b) there.

---

## C. Money

### Q-TDS. TDS, GST and currency on invoices
Evidence: invoices model GST only; no TDS or currency fields. The agreement text promises TDS handling (lib/agreement.ts:143). Parked on 30 November. Needs your CA.
Options: (a) add TDS and currency fields before launch; (b) after launch, with the agreement wording softened now.
Recommendation: (a). Retrofitting tax onto paid invoices is painful.

### B5. Payout hardening
Evidence: creator bank edits do not set the "changed" flag (finding H4), and nothing stops a bank change while an invoice is open.
Options: (a) leave; (b) database trigger for the flag, plus lock bank edits while an invoice is sent, requiring BCN confirmation.
Recommendation: (b).

### B6. One source of price
Evidence: `commercial_rate`, `estimated_pay`, `max_budget`, `invoice_link` are old price columns still around (db-audit).
Options: (a) keep; (b) retire after a data check and remove the trigger that mirrors them.
Recommendation: (b). Your rule is one budget for creators.

---

## D. Security

### S1. Payout encryption
Evidence: without `PAYOUT_ENCRYPTION_KEY`, bank and PAN are saved in plain text with no error (lib/payoutCrypto.ts:19-31).
Options: (a) keep and rely on the health warning; (b) refuse to save without the key in production; (c) (b) plus key id and a separate key for Instagram tokens.
Recommendation: (c). Also confirm the key is set in Vercel and that `scripts/encrypt-payouts.mjs` has been run.

### S2. Admin code in email subject and logs
Evidence: the 6 digit code appears in the email subject and the email log (lib/emails/admin.ts:21, lib/email.ts). Outside production it is also printed to the terminal when email is not set up (lib/admin/signIn.ts:39), which is fine.
Options: (a) keep; (b) neutral subject, code in the body only, never logged.
Recommendation: (b).

### S3. CAPTCHA on public forms
Evidence: enquiry, apply and brand sign-up have rate limits only.
Options: (a) Cloudflare Turnstile; (b) hCaptcha; (c) none, with stricter limits.
Recommendation: (a), it fits your Cloudflare stack.

### S4. "This email already has an account" answers
Evidence: the forms say so openly.
Options: (a) keep for usability, with a per-day limit added; (b) identical reply for everything.
Recommendation: (a).

### S6. Admin sign-in alerts
Evidence: no sign-in alert exists. Comments say there is one (app/actions/unified-auth.ts:33; stale comment CQ-16) but a search of lib/admin, lib/teamUpdates.ts and lib/notifyTeam.ts finds no code that sends it. The .env.example text also lists admin sign-ins among Slack updates; Not verified in the live setup.
Options: (a) Slack only; (b) email owners; (c) Slack always plus email to owners for a new IP.
Recommendation: (c).

### S7. Admin session length
Evidence: the admin cookie lasts 12 hours (lib/admin/session.ts) and is re-checked against the staff record and a sign-out cutoff on every request (lib/admin/guard.ts), but a session still survives a password reset (finding M5, staff.ts:112-137).
Options: (a) keep; (b) 8 hours; (c) re-enter the code for owner-only actions.
Recommendation: (b).

### S10. Settings only you can check (not a decision, a to-do for you)
Supabase "allow new users to sign up", password policy, recovery link lifetime, JWT expiry, whether `purge_old_logs` is scheduled, Upstash set, HSTS on the live domain, whether `[TEST]` rows exist in production. Steps are in docs/audit/04-database.md section 8 and docs/audit/02-security.md section 4.

---

## E. Database

### B2. How brands may write to the database
Evidence: brands are protected by triggers that list what they may not change, not by a list of what they may (finding M-2, DB-01).
Options: (a) keep; (b) allow-list on insert and update with column privileges.
Recommendation: (b).

### B7. Static posts
Evidence: statics are stored as videos in slots 21 to 40 (0062:454).
Options: (a) keep; (b) add a real `static` type before volume grows.
Recommendation: (b).

### B8. How migrations are run
Evidence: SQL files are applied by hand; generated types are hand-edited (CQ-08); the live state is Not verified.
Options: (a) as now; (b) Supabase CLI migrations plus a CI step that regenerates types and fails on a diff, and health checks extended past migration 0052.
Recommendation: (b), after the live schema is exported (see 04-database.md section 8).

### B10. Retention
Evidence: no period for leads, messages and system events; the purge runs only if pg_cron is on.
Options: set periods (for example leads 24 months, messages 24 months, system events 90 days) or keep forever.
Recommendation: set them; confirm the periods with your lawyer for the data you hold.

### B11. Dead schema
Evidence: `admin_notes` has no writer, `admins` is unused, dead status values (`invoices.approved`, `void`, `campaigns.draft` and others, CQ-04).
Options: (a) leave; (b) one cleanup migration after you confirm nothing outside the repo reads them.
Recommendation: (b), at the end of the lifecycle build.

### B12. Erasing a person's data
Evidence: closing an account only changes status; payout, address, social and Instagram data stay (DU-12).
Options: (a) an admin "erase my data" action that anonymises the creator and keeps invoices and payments for tax; (b) keep as is and say so in the privacy page.
Recommendation: (a) before wider launch.

### B13. Where authorisation lives
Evidence: the service role is used in 75 files and the app checks are the only boundary for most data (finding H7).
Options: (a) keep and add tests; (b) move creator and brand reads onto RLS-backed clients where policies exist.
Recommendation: (a) now, (b) for the few cases noted in the security report.

### B14. Merge the deal tables
Evidence: one deal is spread over `brief_creators`, `brief_creator_tracking`, `deal_offers` and `campaign_creators` (04-database.md section 6).
Options: (a) keep; (b) merge into one `deals` table with a state machine and history table.
Recommendation: (b), done inside the lifecycle build so the state machine is written once. It is the largest migration in the plan; the plan in 04-database.md is a proposal only.

---

## F. Process, brand and hosting

### D8. Icons
Evidence: lucide-react in 45 files; your rule is no lucide.
Options: (a) keep; (b) an inline SVG set and remove the package.
Recommendation: (b), in the polish phase.

### D9. One token file
Evidence: design tokens live in five places and the landing page has its own palette (accent #f2802e against #c4a370) (CQ-07).
Options: (a) keep two; (b) one tokens file with two named themes.
Recommendation: (b). Needs your choice of whether the landing keeps its own accent.

### D10. The name
Evidence: "blackcoffee network" appears in 87 places; the product is BCN.
Options: (a) BCN everywhere; (b) the long name everywhere; (c) both, defined.
Recommendation: (a) in the product, long name only in legal text.

### D11. Landing numbers
Evidence: "1000+ creators", "38 brands", "15 days" are hardcoded; the page shows 34 logos (WR-17).
Options: (a) keep; (b) read from the database; (c) remove.
Recommendation: (b) for creators and brands, with the logo count reconciled.

### D15. Missing-migration fallbacks
Evidence: 105 places turn a missing table into an empty list (lib/data/schemaGuard.ts), which hides real errors.
Options: (a) keep; (b) remove once the live schema is confirmed at 0063.
Recommendation: (b). Needs the production check first.

### F1. A staging database
Evidence: there is no separate environment; this audit could not test anything against a real Supabase project. The test accounts script creates `[TEST]` rows in whichever database `.env.local` points at.
Options: (a) a second Supabase project for staging; (b) keep one.
Recommendation: (a), before the build run. Without it the "test each flow" step of the build is not safe.

### F2. Mumbai move
Evidence: on hold since 14 November; live database is Tokyo; `vercel.json` region hnd1.
Options: (a) stay; (b) move.
Recommendation: your call on data-residency need; nothing in the audit blocks either.

### F3. Existing roster
Evidence: 90 imported creators have no login (REBUILD_STATUS, as of 14 November; not verified live). Bulk invites were parked.
Options: invite in batches by email after the email outbox exists (CQ-12), or one by one.
Recommendation: batches, after the outbox.

### F4. Legal text
Evidence: privacy and terms describe features that do not exist and use the wrong entity name in places (old review, DECISIONS 2026-11-13). Not verified against the current text by a lawyer.
Options: lawyer rewrite after the product is built, or now.
Recommendation: after the build, but before launch. Usage rights (D4) and TDS (Q-TDS) feed the text.

### F5. Instagram verification
Evidence: code and cron exist; the Meta app approval is Not verified (docs/architecture/INSTAGRAM_SETUP.md).
Options: finish Meta approval, or hide the button.
Recommendation: finish approval; it is a setup task for you and Claude can walk through it.
