# 04. Database audit

Date: 2026-12-08. Read only: no app code, migration or database was changed.

## READ THIS FIRST: source of truth

**The live Supabase schema was NOT accessed. Everything below is "from repo only".**
The anon key is refused by the API schema endpoint (HTTP 401, "only the service_role key can be used"), and policies, triggers and functions are not visible through the API at all. They need a direct database connection. I did not use the production service-role key. So this audit compares migrations 0001 to 0063, `lib/database.types.ts` and the Zod schemas with each other, and the live-versus-migrations comparison is **Not verified**. Exact export steps are in section 8.

What replaces the live check: all 63 migrations were applied, in order, to a throwaway in-memory Postgres with a Supabase shim, and the policies were tested there (section 5). That shows what the migrations do, not what is deployed.

Other sources: docs/audit/work/db-audit.md (structure and policies, DB ids), db-usage.md (every query, DU ids), rls-test-results.md (local tests), server-audit.md (SV ids).

## 1. Structure

### 1.1 Counts

41 tables, 1 view (`campaign_stats`), 9 Postgres enums (everything else is text plus CHECK), about 55 functions, about 35 triggers, 2 storage buckets, 1 extension in use (pgcrypto), one optional pg_cron job (`purge-old-logs`). RLS is enabled on every table.

### 1.2 Entity relationships

The diagrams are in docs/audit/img/ (ER1.png, ER2.png, ER3.png) and in the Word file. Lines are simplified and may pass behind a box.

![ER 1](img/ER1.png)
![ER 2](img/ER2.png)
![ER 3](img/ER3.png)

### 1.3 Tables, in plain words

| Table | What it is for | Written by | Read by |
|---|---|---|---|
| creators | One row per creator and applicant. Status applied, in_review, approved, rejected | application form, admin review, creator profile (5 columns) | portals, admin |
| creator_social_profiles, creator_sample_links, creator_categories | Socials, up to 3 sample links, categories | creator, admin | admin, brand profile cards |
| creator_payout_details | Bank, PAN, GSTIN, billing address, `bank_changed_at` | creator | owner admins, invoices |
| creator_shipping_addresses | Where products are sent | creator | admin |
| creator_agreement_acceptances | Platform agreement click-through, by version | creator | portal gate |
| creator_instagram | Verified Instagram numbers and encrypted token | Instagram callback and cron | admin, creator |
| creator_messages | Creator and BCN messages per brief | creator, admin | both |
| brands | Brand accounts. Status active, inactive | admin, brand self-signup | portals |
| leads | Landing-page enquiries | public form | admin |
| campaigns, campaign_finance | A campaign and its BCN-only budget | admin; DB trigger for brand requests | everywhere |
| briefs, brief_pricing, brief_target_categories, brief_reference_files, brief_messages, brief_events, brief_approvals | The brief and everything attached to it | admin, brand | admin, brand, creator (limited) |
| brief_creators, brief_creator_tracking (the deal), deal_offers, brief_applications | Which creators are on a brief, the money terms, every offer and counter, applications | admin, creator via functions | admin, creator |
| campaign_creators | Per creator per campaign: agreement files and drop/settlement | admin | admin, creator (limited) |
| deliverables, deliverable_revisions, video_comments | Script and video items, their history, brand comments | creator, admin, brand | all three |
| invoices, payments | One invoice per creator per campaign; payment equals invoice total | creator, admin | creator, admin |
| staff_accounts, admin_session_cutoffs | Admin staff (not Supabase users) and sign-out cutoffs | owner admins | login |
| categories, content_styles, option_items | Lookup lists | admin | forms |
| system_events, email_log, rate_limit_hits | Health, mail log, rate limit | system | owners |
| admins, brand_inquiries, admin_notes | **Not used** (see 1.5) | nobody | nobody |

Full column lists with types, nullability, defaults and checks for every table are in docs/audit/work/db-audit.md section 1, and every column's readers and writers in db-usage.md section 3.

### 1.4 Enums, status fields and what restricts them

Postgres enums: creator_status, social_platform, brand_status, brief_decision, deliverable_type, deliverable_status, deliverable_rejected_by, shipping_status_type, content_format. All other "enums" are text with a CHECK.

| Status field | Values | Order enforced in the database? |
|---|---|---|
| campaigns.status | draft, requested, live, paused, completed, cancelled | **Yes**, full state machine (0060) |
| brief_creator_tracking.offer_state | offered, countered, accepted, declined, withdrawn, expired | **Yes** (0062 guard_deal) |
| briefs.review_status | draft, pending, approved, declined | Brand side only |
| deliverables.status | pending_admin, pending_brand, approved, rejected | Creator side only; admin changes are free |
| invoices.status | sent, returned, approved, paid, void | Paid is final and set by the payment trigger; a direct update to paid with no payment is not blocked |
| creators.status | applied, in_review, approved, rejected | **No** |
| brands.status | active, inactive | **No**, and no policy reads it |
| brief_creators.decision | pending, accepted, rejected | **No** |
| brief_applications.status | pending, shortlisted, declined | **No** (a creator can insert any value) |
| shipping_status | not_shipped, shipped, delivered | **No** |
| leads.status | new, contacted, closed | No |

Values nothing ever sets (but code still reads): invoices approved and void; campaigns draft; deliverables pending_brand and rejected_by brand; brief_creators decision pending; payments initiated, failed, method payout.

### 1.5 Unused tables, columns and duplicated data

Unused tables: `admins` (and about 15 policies that depend on `is_admin()`, which is always false because staff are not Supabase users), `brand_inquiries` (replaced by `leads`), `admin_notes` (no writer; its `author` is a uuid and cannot hold an admin email).
Unused or one-sided columns: creators.shoot_setup, deliverables.admin_review_started_at, deliverables.brand_decided_at (read, never written), invoices.pdf_path, payments.provider_ref, campaign_creators.dropped_by (never read), campaigns.request_note (read, never written), campaign_finance.brand_fee, campaigns.cancelled_at, briefs.max_budget and briefs.estimated_pay (your rule is one budget, no max budget; still stored and still sent to the brand page, see 02-security H2), brief_creator_tracking.invoice_link and invoice_received_at (legacy invoice route), function creator_has_approved_script.
Duplicated data (same fact in several places):
- Price: briefs.estimated_pay (text), brief_pricing.creator_pay, deal_offers, brief_creator_tracking.rate_per_*, brief_creators.commercial_rate (text, mirrored by a trigger), campaign_finance.creator_budget.
- Agreement files: brief_creators.mou_* and campaign_creators.* (trigger-synced one way).
- Paid state: brief_creators.payment_completed_at, invoices.status and payments.
- Category: creators.category_id and creators.creator_categories.
- Accepted: brief_creators.decision, brief_creator_tracking.offer_state and brief_applications.status.
- Videos: briefs.videos_needed (per creator) versus videos_wanted (total); statics stored as deliverables of type video in slots 21 to 40.

### 1.6 Missing keys, indexes and uniqueness

- No unique index on `lower(creators.email)` or `lower(brands.contact_email)` (only plain indexes, 0054). "One email, one role" is app code and racy.
- No foreign key from deliverables or brief_approvals to brief_creators; video_comments.brief_id can differ from its deliverable's brief.
- Missing indexes for RLS and lookups: deliverables(creator_id), campaign_creators(creator_id), brief_approvals(creator_id), creator_messages(creator_id). creators(auth_user_id) is indexed twice (index plus unique).
- Money is integer rupees with no currency or TDS column; invoice `lines` and `seller` are free JSON; gst_amount is not tied to gst_rate.
- Retention: only email_log, brief_events and rate_limit_hits are purged, and only if pg_cron runs.

### 1.7 Differences between live, migrations, types and Zod

| Compared | Result |
|---|---|
| Live database vs migrations | **Not verified** (no access). REBUILD_STATUS.md says 0063 was not yet run on 30 Nov. Migrations are applied by hand in the dashboard; there is no supabase/config.toml and no version table |
| Migrations vs lib/database.types.ts | Columns match one for one. The file says "generated" but is hand-edited: 41 empty `Relationships`, late columns optional instead of nullable, 8 of 9 enums, 10 of about 55 functions, `rate_limit_hits` absent |
| Migrations vs Zod (lib/schemas) | Lengths, regexes and fee ranges agree. Zod-only limits that the database does not have: videosNeeded 20, creatorsNeeded 500, productUnits 10000, referenceLinks 5, UTR and invoice number character sets, lead field lengths. No size or element checks for creators.languages, content_styles, equipment. payoutDetailsSchema has no upi_id although the DB accepts it |
| Docs vs migrations | supabase/README.md is stale (lists 0001-0014 and 0053, describes a removed `verified` trigger and masking). 0063's header says re-running 0062 "refuses"; 0062 has no such check, and 0062 is not safe to re-run after 0063 |

## 2. Security

### 2.1 Row Level Security, in plain English

Admin and most brand-portal and creator-money reads use the service-role key, which skips RLS. So RLS protects only what a creator or brand can do with their own login directly against the database API.

| Table or group | What each role can do (anonymous / creator / brand) |
|---|---|
| categories, content_styles, option_items | Everyone can read (intended: the application form needs them). Writes service role only |
| creators | Creator: read own row; update only 5 columns (bio, category, styles, languages, password flag) by a trigger allow-list. Cannot insert or delete. Anonymous and brand: nothing |
| creator_social_profiles, sample_links, categories, shipping, agreement acceptances | Creator: read and write own only (acceptances: read and insert, no update). Others: nothing. Policies do not check that the creator is approved |
| creator_payout_details | Creator: full read and write of own row (no status check, no trigger). Others: nothing |
| creator_instagram | No policy: service role only |
| creator_messages | Creator reads own; inserts only as creator on a brief they belong to |
| brands | Brand reads own row. Nobody but the service role writes |
| briefs | Anonymous: nothing. Creator: read briefs they are agreed on, or open approved briefs in their category (column grant hides money and internal columns). Brand: read own shared briefs or own brand-origin briefs; insert and update own with a deny-list guard; delete own drafts |
| brief_creators | Creator: read own rows (limited columns). Brand: read rows of own shared briefs (limited columns, includes some timestamps). No user writes |
| brief_pricing | Creator: read for open approved briefs. Brand: no policy |
| brief_creator_tracking, deal_offers, campaign_finance, video_comments | Revoked from everyone: service role only |
| brief_applications | Creator: read own; insert own with weak checks (status and fee not constrained) |
| brief_target_categories | Everyone can read (maps every brief id, including unpublished, to categories) |
| brief_approvals, brief_messages | Brand: read own briefs'; limited update and insert |
| deliverables | Creator: read own, insert own video, resubmit own after changes asked (trigger limits it). Brand: read own shared briefs' non-pending items |
| campaigns | Creator: read campaigns they are agreed on (all columns, includes owner_email). Brand: read own (all columns) |
| campaign_creators | Creator: read own, limited columns |
| invoices, payments | Creator: read own |
| leads, email_log, brief_events, staff_accounts, system_events, rate_limit_hits, admin_session_cutoffs, brief_reference_files, admin_notes, brand_inquiries | RLS on, no policy: service role only |
| admins | Policy needs `is_admin()`, always false: dead |

### 2.2 Role matrix (select, insert, update, delete)

Staff are not database roles at all. Both admin roles (owner, team) reach the database only through the service role after an app-level cookie check, so the database cannot tell an owner from a team member. The difference between owner and team (PAN and bank, team, health, drop creator) exists only in app code. The table lists what each login can do directly against the database API. S select, I insert, U update, D delete, dash none, own = own rows only.

| Table | Anonymous | Creator | Brand | Admin owner / team |
|---|---|---|---|---|
| categories, content_styles, option_items | S | S | S | service role: all |
| creators | - | S own, U own (5 columns) | - | service role: all |
| creator_social_profiles | - | S I U D own | - | all |
| creator_sample_links | - | S I U D own (max 3) | - | all |
| creator_categories | - | S own | - | all |
| creator_payout_details | - | S I U D own | - | all |
| creator_shipping_addresses | - | S I U D own | - | all |
| creator_agreement_acceptances | - | S I own | - | all |
| creator_instagram | - | - | - | all |
| creator_messages | - | S own, I as creator | - | all |
| brands | - | - | S own | all |
| campaigns | - | S where agreed | S own | all |
| campaign_finance | - | - | - | all |
| campaign_creators | - | S own (limited) | - | all |
| briefs | - | S eligible (limited columns) | S own, I own, U own, D own draft | all |
| brief_pricing | - | S open briefs | - | all |
| brief_target_categories | S | S | S | all |
| brief_creators | - | S own (limited) | S own briefs (limited) | all |
| brief_creator_tracking, deal_offers, video_comments | - | - | - | all |
| brief_applications | - | S own, I own | - | all |
| brief_approvals | - | - | S own, U own (limited) | all |
| brief_messages | - | - | S own, I own | all |
| deliverables | - | S own, I own video, U own (resubmit) | S own shared (non-pending) | all |
| deliverable_revisions | - | S own | - | all |
| invoices, payments | - | S own | - | all |
| leads, brief_events, email_log, staff_accounts, system_events, rate_limit_hits, admin_session_cutoffs, admin_notes, brief_reference_files | - | - | - | all |
| admins | - | - | - | all (policies dead) |

Public inserts (enquiry, application, brand signup) do not go through anonymous table access: they run as server actions that use the service role after a rate limit check.

### 2.3 The checks you asked for

| Check | Result |
|---|---|
| A user changing their own role | There is no role column on users. Staff roles live in staff_accounts, service role only. Not possible |
| A creator changing their own status | Blocked by the allow-list trigger (0052). Confirmed in the local test (section 5) where marked |
| A creator changing payout fields | **Allowed on their own row, including `bank_changed_at`**: finding DB-03 / 02-security H4 |
| A brand changing BCN-only brief columns | **Allowed for columns not on the deny-list**: finding DB-01 / 02-security H3 |
| Reading another user's rows by changing an ID | Blocked by policy for creator A against B and brand A against B (db-audit section 3; section 5 here) |
| Policies that trust user_metadata | **None.** No migration mentions user_metadata or app_metadata. The app writes only a display name to user_metadata (application.ts:70) and never reads it for access decisions |
| SECURITY DEFINER functions | About 25. All pin `search_path = public`. None take SQL from the caller. **Missing revokes** on creator_can_invoice, campaign_blockers, creator_has_script, creator_has_approved_script, creator_accepted_on_brief, creator_on_campaign, is_admin, so anonymous can call them with any uuid. The money functions (accept_deal, accept_application, drop_creator, has_live_invoice and others) are correctly revoked and callable by the service role only. One trigger spoofs the service role claim mid-transaction (DB-12) |
| Views that bypass RLS | One: campaign_stats, owner-run, safe only because anon and authenticated are revoked. A Supabase advisor will flag it. Fix: `security_invoker` or keep the revoke and test it |
| Grants to anon | No explicit grant exists. The migrations rely on Supabase's default grants, which give anon and authenticated all rights on public tables and are limited only by RLS. Live default grants: **Not verified** |
| Storage policies | **None in any migration.** Both buckets (agreements, brief-references) are private, 10 MiB, PDF and image types, accessed only through the service role and 60 second signed URLs. Whether storage.objects has RLS on and no policy: **Not verified** live. Bucket creation uses `on conflict do nothing`, so existing bucket settings are not updated |
| Service role key usage | One `server-only` factory (lib/supabase/admin.ts), imported in 75 files; one anon-key server client (lib/supabase/server.ts) in 29 files. No browser client. No secret reaches client code |

## 3. How the app uses the database

Source: docs/audit/work/db-usage.md. It holds the full table of 574 call sites (file, line, operation, tables and columns, client, trigger, who may run it, error handling) and 21 flow traces.

### 3.1 Clients

| Client | Key | Files | Goes through RLS |
|---|---|---|---|
| createClient() lib/supabase/server.ts | anon key plus the user's cookie | 29 | Yes |
| createAdminClient() lib/supabase/admin.ts | service role | 75 | No |
| Browser client | none exists | 0 | n/a |
| middleware.ts and lib/health/probes.ts | their own anon clients | 2 | Yes |

574 `.from` and `.rpc` call sites in app, lib and middleware; 174 are writes; about 360 do not capture `error` at the call site (a rough count; the important ones are listed in db-usage section 5).

### 3.2 Flow to table map (short form)

| Flow | Screen | Server code | Tables | What changes next |
|---|---|---|---|---|
| Creator applies | /become-a-creator/apply | submitApplication (application.ts:41) | auth user, creators, creator_categories, social, sample links, creator_instagram | admin queue; emails; Slack |
| Approve creator | /admin/creators | reviewCreator (review.ts:44) | creators | password link email |
| Brand enquiry | /brands#contact | submitBrandInquiry (brand-inquiry.ts:29) | leads | owner emails; To-do |
| Create brand | /admin/brands/new | createBrand (brand.ts:35) | auth user, brands | set-password email |
| Brand requests brief | /brand/briefs/new | submitBriefAsBrand (brand-portal.ts:120) | briefs; trigger makes campaigns row | admin To-do; emails |
| Admin accepts brief | brief page | updateBrief intent accept (brief.ts:271) | briefs; trigger makes campaign live | brand email |
| Send offers | add creators | sendOffers (campaign.ts:334) | brief_creators, brief_creator_tracking, deal_offers, brief_applications | creator email |
| Accept offer | /creator/offers | acceptOffer (offer.ts:46) calls accept_deal | tracking, deal_offers, brief_creators, campaign_creators | agreement step |
| Agreement | admin and creator | journey.ts, creator-journey.ts | brief_creators, campaign_creators, storage | script share |
| Video | /creator/briefs/[id] | submitDeliverable (deliverable.ts:36) | deliverables, deliverable_revisions (trigger) | brand email; Slack |
| Review video | brief page | adminReviewDeliverable (brief.ts:470) | deliverables | creator email |
| Invoice | /creator/invoices | sendInvoice (offer.ts:164) | invoices | Slack; payments To pay |
| Pay | /admin/payments | recordPayment (campaign.ts:931) | payments; trigger marks invoice paid; brief_creators | creator email |
| Complete campaign | campaign hub | completeCampaign (campaign.ts:196) | campaigns; trigger closes briefs | applicants emailed |

### 3.3 Flags

| Flag | Result |
|---|---|
| Writes straight from the browser | **None.** No client component touches Supabase |
| Missing server-side permission checks | Few: setBrandPassword in brand-auth.ts has only a session check (a better duplicate exists); every lib/data reader takes no session and relies on the caller; the owner-only masking of PAN and bank is by caller convention |
| Validation | Zod on most; hand checks on a few; no `.strict()` |
| Ignored errors | about 360 call sites; important ones: loginBlock.ts:19 (a failed ban is only logged), campaign.ts:955, brand-portal.ts:278-279, offer.ts rollback, application.ts rollback |
| Multi-step writes with no transaction | sendOffers (3 steps), cancelCampaign (campaign then offers), recordPayment (payment then flag), category delete-then-insert (2 places, leaves zero categories on failure, which for a brief means "open to all"), every file upload then row insert, submitApplication (7 steps), createCampaign. Atomic and good: accept_deal, accept_application, drop_creator |
| Repeated or N+1 queries | getBrandDashboard (about 8 queries per brief on every brand page), the daily reminders cron (per row, no maxDuration), sendOffers (5 awaits per creator), whole-table reads in inbox, creator queue and payments (a URL with up to 5000 ids) that will truncate at the API's max rows (1000 by default, not verified) |
| select('*') of sensitive columns | brand page gets the whole briefs row (02-security H2); creator form gets the full decrypted account number and PAN (DU-05) |
| Service role where RLS would do | deliverable.ts, opportunity.ts, creator-messages.ts, approvals.ts, brand-portal.ts, lib/data/opportunities.ts: correctness depends on each `.eq` being right (they are, in the files read) |
| Mock data | None in app, components or lib. Six prototype folders are static and outside the app |
| Screens not connected to the database | None found. Redirect-only pages: /admin/finance, /admin/action-required, /brand/home, /brand/dashboard |

## 4. Findings, ranked

Ids come from the detail files. Where an item also appears in 02-security.md it is marked.

### Critical
None verified from the repository. See 02-security H1 for the condition that would make one.

### High

- **DU-04. A brand page receives the whole `briefs` row, including estimated_pay and max_budget** (02-security H2). Brand can also write unlisted brief columns (DB-01; Medium after the local test, 02-security M20). Location: lib/data/brief.ts:649 (and 0062:61-115, 0043:23 for the write side). Impact: the creator-pay estimate reaches brands; planted script links reach creators. Fix: explicit brand-safe column list in the query; allow-list guard on INSERT and UPDATE.
- **DB-03 / DU-06. Creator controls the bank-change flag; encryption optional** (02-security H1, H4). Location: 0024:32, payout.ts:38-39, payoutCrypto.ts:19-31. Fix: trigger plus fail-closed key.
- **DU-01. Brand password stamp silently fails, so password reset sends nothing** (02-security H6; confirmed by local test 1.45). Location: brand-auth.ts:136-141, 0008:69-78, auth.ts:66-67. Fix: service-role stamp; test the journey.
- **DU-03. Authorization is app code on the service role, with no database backstop** (02-security H7). Fix: per-role query helper plus tests.

### Medium

- **DB-02 / DU-11. Account status is not enforced in RLS.** Brands with status inactive and applicants keep write access once they have a session. Location: policies on briefs, brief_messages, creator_* tables. Fix: `is_active_brand()` and `is_approved_creator()` in write policies.
- **DB-05. SECURITY DEFINER helpers callable by anonymous.** 0057:450, 0062:476, 0063:446. Fix: revoke execute from public and anon.
- **DB-06. Brand can read payment and commercial timestamps.** 0052:37-55. Fix: remove commercials_agreed_at, payment_completed_at, shipping_tracking from the brand grant.
- **DB-07. Creators and brands can read all columns of campaigns** (owner_email, created_by, pause_reason, request_note). 0057:99-107. Fix: column grants.
- **DB-08. brief_applications insert does not constrain status, decided_at or suggested_fee.** 0032:70. Fix: WITH CHECK plus trigger.
- **DB-09. No unique email constraints.** 0054. Fix: unique functional indexes.
- **DB-10. No admin identity in the database.** About 15 dead policies; audit columns are free-text emails. Fix: staff model decision (OPEN-QUESTIONS).
- **DB-11. Transitions not enforced** for creators.status, deliverables.status (admin), invoices.status, applications, decision, shipping, brands.status. Fix: triggers.
- **DB-12. Money modelling and the claim-spoofing trigger.** 0061:18-33, 0062:403-422. Fix: single price source, explicit bypass, TDS and currency fields.
- **DB-13. Types file not generated.** Fix: regenerate and add a CI diff.
- **DB-14. Migration state unknowable; health checks stop at 0052.** Fix: Supabase CLI migrations plus a version table.
- **DU-07. Non-atomic multi-step writes.** Fix: move sendOffers, cancelCampaign, recordPayment into functions; insert-then-delete for categories.
- **DU-08. Ignored write errors**, notably the failed login ban. Fix: surface to the admin.
- **DU-09 / DU-10. Whole-table reads, long `.in()` lists, N+1 in brand dashboard and reminders cron.** Fix: paginate or filter in SQL, batch, set maxDuration.
- **DU-12. No personal data deletion.** Fix: erase action keeping invoices and payments.
- **DU-05. Creator form receives the full decrypted account and PAN.** Fix: masked values by default.

### Low

DB-16 dead objects; DB-17 unbounded arrays and text; DB-18 deliverable edge cases; DB-19 policy hygiene; DB-20 missing FKs; DB-21 missing indexes; DB-22 retention; DB-23 auth signup setting not verified; DB-24 brief_target_categories readable by anon; DB-25 verified Instagram not bound to profile fields; DB-26 agreement acceptance can be backdated; DB-27 campaign_stats view; DB-28 seed re-run overwrites labels; DB-29 bucket settings; DU-13 to DU-19. Details in db-audit.md section 6 and db-usage.md section 6.

## 5. Tests on a local database

Method and limits: PGlite (real Postgres in WASM, reports PG 19; Supabase runs 15 or 17) plus a Supabase shim (roles anon, authenticated, service_role with BYPASSRLS; auth.uid(), auth.role(), auth.jwt() read from `request.jwt.claims`; a minimal storage schema). Standard Supabase default grants were applied before the migrations, because that is what the platform does. Each test runs in a transaction with `SET LOCAL ROLE` and a JWT claim, then rolls back. Every cell was run twice, with triggers on and with triggers off. Scripts: docs/audit/work/rls-tests/. Full results and reproducing SQL: docs/audit/work/rls-test-results.md.

| Result | Count or finding |
|---|---|
| Migrations applied | 63 of 63, zero edits (the pg_cron block skipped itself through its own exception handler) |
| Schema seen | 41 tables and 1 view, RLS on every table, 57 policies, no FORCE RLS, no policy on storage.objects or storage.buckets |
| Generic matrix (tables x 9 actors x S/I/U/D, both modes) | 0 cross-tenant reads or writes; 0 anonymous reads outside the public lists; 0 brand reads of any money column; 0 creator reads of another creator; anonymous writes nothing |
| Targeted scenarios | 325: 289 blocked as expected, 29 informational, 7 unexpected successes |
| user_metadata and app_metadata | A stranger claiming admin in both changed nothing. No policy or function reads them |
| Creator updates own status | Blocked by the trigger allow-list. With triggers off the policy alone would allow it (L-4) |
| Brand reads money | None, including through brief_creators and campaign_stats (revoked) |
| Bank flag (M-1) | **Failed**: creator updates account number and IFSC and nulls bank_changed_at |
| campaigns columns (M-2) | **Failed**: brand and creator read owner_email, created_by, request_note (which can hold a budget) |
| Brand edits brief (L-3) | **Failed**: brand changes videos_wanted and script_link after approval; sets owner_email and created_by on insert |
| Self-set application outcome (L-1) | **Failed**: creator inserts brief_applications with status shortlisted |
| Definer helpers (L-2) | **Failed**: anonymous calls campaign_blockers and creator_can_invoice with any uuid |
| Brand updates its own brands row | Ran, 0 rows, no error. This confirms 02-security H6: the password_set_at stamp does nothing |
| Grants (L-5) | anon and authenticated hold ALL privileges including TRUNCATE on every table; sensitive tables rely on default-deny RLS only |
| campaign_stats (L-6) | Safe only through a REVOKE; if it is missing anonymous reads every brand's committed and paid amounts |
| Storage | No policies, so every non-service role is denied list, read, write, delete and bucket changes |

UNTESTED: PostgREST, GoTrue and the Storage API; the live project; owner versus team; a user holding both a creator and a brand row; concurrency in slot guards; policy performance.

## 6. Proposed clean schema (proposal only, nothing applied)

Goal: keep what works (the campaign state machine, the deal state machine, the money functions, the allow-list on creators), remove duplication, and make the database the place where roles and transitions are enforced. This is a proposal for your decision. It does not change any file in the app.

### 6.1 Principles

1. One source for each fact. Price lives on the deal only; campaign budget lives on the campaign only; paid state is derived from payments.
2. Staff exist in the database (a `staff` table with a role) and every audit column points at it. Roles: owner, founder, finance (HR with finance access), executor. Executors are scoped by an assignment table.
3. Every status has a CHECK or enum and a transition trigger. No status value that nothing sets.
4. Brands and creators read through narrow views or column grants that cannot return money or internal columns.
5. Multi-table writes are single functions (RPC), so they are atomic.
6. Soft and hard deletion rules are written down: invoices and payments are never deleted; personal data can be erased.

### 6.2 Target tables

| Group | Tables | Change from today |
|---|---|---|
| People | `profiles` (auth user id, role: creator, brand, staff), `creators`, `brands`, `brand_contacts` (several contacts per brand, optional), `staff` (role, active), `staff_assignments` (staff, campaign) | Adds staff and assignments. Unique lower(email) per table |
| Creator detail | `creator_socials`, `creator_samples`, `creator_categories`, `creator_payout` (encrypted columns, `bank_changed_at` set by trigger), `creator_address`, `agreement_acceptances` (version, hash, ip), `creator_instagram` | Same, with the bank trigger and accept hash |
| Work | `campaigns` (status machine, budget_creator nullable BCN only, brand_price BCN only), `briefs` (adds usage_rights, usage_months, exclusivity, paid_ads; drops estimated_pay, max_budget), `deals` (one row per creator per brief: terms, state, fee per video, fee per static, expiry; replaces brief_creators, brief_creator_tracking, brief_pricing, commercial_rate, campaign_creators agreement columns), `deal_events` (replaces deal_offers: every offer, counter, accept), `applications` | Merges five price and deal tables into two |
| Delivery | `deliverables` (type enum: script, video, static; revision; status), `deliverable_versions`, `comments` (brand and BCN on a deliverable) | Adds static type, removes the slot 21-40 trick |
| Money | `invoices` (status sent, returned, paid; adds tds_amount and currency), `invoice_lines`, `payments` (one per invoice, method bank_transfer) | Lines as rows; drops approved, void, initiated, failed, payout |
| Communication | `messages` (thread per campaign: brand-BCN and creator-BCN), `activity` (timeline), `notifications` (outbox with retry) | Merges brief_messages, creator_messages, brief_events; adds an outbox |
| Pipeline | `leads` (adds converted_brand_id) | Lets a lead become a brand |
| Operations | `system_events`, `rate_limits`, `email_log` | Unchanged; purge for all |
| Lookup | `categories`, `content_styles`, `option_items` | Unchanged |

Dropped: admins, brand_inquiries, admin_notes (or give admin_notes a staff author), is_admin() and its dead policies.

### 6.3 Migration plan

Written so that production is never touched until you apply it. Every step is tested on a local or staging database first and ships with its own test.

| Step | What | Risk | Test |
|---|---|---|---|
| M1 | Security fixes only, no data change: revoke anon on definer functions; allow-list guard for brief writes; bank_changed_at trigger; status checks in write policies; brand password stamp via service role; unique email indexes | Low | RLS tests per role on staging |
| M2 | Staff in the database: `staff`, assignments; keep the cookie login but resolve role from the table; audit columns become foreign keys | Medium | role matrix tests |
| M3 | Constraint pass: transition triggers for creators, brands, invoices, deliverables, applications; drop unread status values after checking data | Medium | illegal-transition tests |
| M4 | Add columns for the new lifecycle: usage rights on briefs, static deliverable type, TDS and currency on invoices, lead to brand link | Low | migration plus UI tests |
| M5 | Merge deal tables: create `deals` and `deal_events`, backfill from brief_creators, brief_creator_tracking, deal_offers, campaign_creators, then switch reads and writes, then drop the old tables | High | row-count and money reconciliation on a copy of production data; run old and new side by side |
| M6 | Merge messages and add the notifications outbox | Medium | email retry tests |
| M7 | Cleanup: drop dead tables and columns, remove migration fallbacks in code, regenerate types | Low | type check and build |

Order matches the fix plan (docs/audit/05-fix-plan.md): M1 first, because it is the security work.

## 7. Decisions for you

Added to docs/audit/OPEN-QUESTIONS.md under "Database": staff identity model, brand write allow-list, brand visibility of payment dates, account status in RLS, payout hardening and bank edit lock, one price source, a static deliverable type, migration process, TDS and currency, retention periods, data erase policy, where authorization lives, whether to adopt the merged deal table.

## 8. How to export the live schema (steps for you)

Do these on your machine. They read structure only, not rows.

1. Install the Supabase CLI and log in: `supabase login`, then `supabase link --project-ref <your project ref>` (the ref is in the Supabase dashboard URL).
2. Export schema only: `supabase db dump --schema public,auth,storage --linked -f live-schema.sql` (add `--role-only` separately if you want roles). This contains tables, columns, constraints, policies, functions, triggers and grants. It does not contain row data unless you add `--data-only`; do not add it.
3. Export policies and grants as a readable list by running these in the dashboard SQL editor and saving the results as CSV:
   - `select schemaname, tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname in ('public','storage') order by 1,2,3;`
   - `select n.nspname, p.proname, p.prosecdef, p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 2;`
   - `select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') order by 1,2,3;`
   - `select id, name, public, file_size_limit, allowed_mime_types from storage.buckets;`
   - `select * from supabase_migrations.schema_migrations order by 1;` (only if the project was ever migrated with the CLI; otherwise skip)
4. Put the files in a folder outside the repo, then tell me the folder. I will diff them against migrations 0001 to 0063 and update this document. Do not paste any key or password into chat or a file in the repo.
5. Also check in the Supabase dashboard (Authentication settings): "Allow new users to sign up", password policy, recovery link lifetime and JWT expiry, and whether the pg_cron extension is enabled.
