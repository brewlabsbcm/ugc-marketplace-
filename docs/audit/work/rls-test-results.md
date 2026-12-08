# RLS test results (local PGlite harness, no live database touched)

Date: 2026-12-08. Branch audit/cleanup. Repo files were only read; nothing in the repo was modified except this file and `docs/audit/work/rls-tests/`.

## 0. Headline

- All 63 migrations applied cleanly on PGlite with zero edits (one pg_cron block self-skipped through its own exception handler).
- Schema: 41 tables + 1 view, RLS enabled on all 41 tables, 57 policies, 0 policies reference JWT claims or user_metadata, 0 tables use FORCE RLS, no policies on storage.objects/buckets (default deny).
- Generic matrix (41 tables + 1 view x 9 actors x select/insert/update/delete, triggers on and triggers off): 0 cross-tenant reads or writes, 0 anon reads outside the public option lists, 0 brand reads of any money column, 0 creator reads of another creator row.
- Targeted tests: 325 scenarios. 289 blocked as expected, 29 informational, 7 unexpected successes (Section 5 lists them). No Critical or High finding.
- Confirmed gaps are Medium (2) and Low (rest). The most important: a creator can change bank details through the REST API without the `bank_changed_at` stamp that admin uses as a payout-fraud flag, and `campaigns.owner_email / created_by / request_note` are readable by brands and creators.

## 1. Harness and limitations

Tooling lives outside the repo (`C:\Users\dhruv\AppData\Local\Temp\claude\s\727987089028\scratchpad\rls-harness`) and a copy of every script is in `docs/audit/work/rls-tests/`.

- Engine: `@electric-sql/pglite` 0.6.2, real PostgreSQL compiled to WASM (reports `PostgreSQL 19.0`, in memory, single connection). Supabase runs PG 15/17, so PG-version-specific behaviour is not covered.
- Supabase shim (`shim.sql`): roles `anon`, `authenticated`, `service_role` (BYPASSRLS), `authenticator`; schema `auth` with `users(id,email,raw_user_meta_data,raw_app_meta_data,...)` and `auth.uid()/role()/email()/jwt()` reading `request.jwt.claims` (and the legacy `request.jwt.claim.*` GUCs) exactly as Supabase defines them; schema `storage` with `buckets`, `objects` (RLS on, no policies), `foldername/filename/extension`; `pgcrypto` from the PGlite contrib bundle.
- Default privileges: I ran `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES/FUNCTIONS/SEQUENCES TO anon, authenticated, service_role` and `GRANT USAGE ON SCHEMA public` BEFORE the migrations, because that is what Supabase does by default. Every table, view and function the migrations create therefore starts with full anon/authenticated privileges, and only the migrations' own REVOKE lines reduce them. If the live project was created with different defaults (Supabase has been discussing opt-in Data API exposure), real exposure is equal or smaller than measured here, never larger.
- Impersonation: each test runs in `BEGIN ... ROLLBACK` with `SET LOCAL ROLE <anon|authenticated|service_role>` and `set_config('request.jwt.claims', <json>, true)`, which is what PostgREST does per request. Fixtures (fake) are created as superuser with a service_role claim so guard triggers pass.
- Two modes: `full` (everything on, the real behaviour) and `rls` (`session_replication_role = replica`, which disables all user triggers and FK triggers but keeps RLS and grants). `rls` mode isolates what the policies alone allow.
- Fixtures: families A and B (creator, brand, campaign x2, 4 briefs, deal, applications, approvals, script + video, invoice + payment, payout details, shipping, messages, instagram row, storage objects), a pending creator P, an admin (row in `admins`), a stranger (signed-in user with no profile), plus global rows (leads, staff_accounts, system_events...). Rows are classified `a`/`b`/`g` by the family id embedded in the row text (ids start `aaaaaaaa-` / `bbbbbbbb-`).

Shim differences that could change results versus real Supabase:

1. Not PostgREST/GoTrue/Storage API. I model their database effect only. PostgREST schema exposure, `Accept-Profile`, resource embedding, `select=*` expansion, JWT signature/alg checks, GoTrue sign-up settings and email confirmation are not exercised.
2. `postgres` here is a true superuser; on Supabase it is a non-superuser with BYPASSRLS that owns the objects. For RLS and SECURITY DEFINER behaviour the two are equivalent (both bypass RLS).
3. pgcrypto lives in schema `public` on PGlite; on Supabase it lives in `extensions`. So `digest()/crypt()/pgp_*` showing as anon-callable in Section 6 is a harness artefact, not a finding.
4. `storage` is a minimal reproduction. Real Storage has more columns, functions (`storage.search`, `can_insert_object`), triggers, bucket `file_size_limit`/MIME enforcement in the API, and signed URL tokens, none of which exist here. Only RLS on `storage.objects` and `storage.buckets` is tested.
5. No pg_cron, pg_net, vault, realtime publications or Supabase event triggers. (The repo has no realtime/publication code.)
6. `auth.uid()` etc. are my transcription of Supabase's definitions; the semantics (null for anon, `sub` claim) are the same.
7. Multi-statement migration files run with `db.exec` as one implicit transaction, same as the SQL editor.

## 2. Migration apply log

Applied in order `supabase/migrations/0001..0063` (63 files). `supabase/updates/2026-11-14_go_live.sql` is a generated concatenation of 0053-0056 and was NOT part of the schema build; separately I applied it on top of 0063 and compared every policy and function body before/after: no change and no error (it is safe to re-run and does not regress later migrations).

Result: 63 OK, 0 failed. No migration needed editing or skipping.

Notes:
- `0052_security_medium_fixes.sql`: the `pg_cron` block is wrapped in `exception when others then raise notice`. `pg_cron` does not exist in PGlite, so the extension and the `purge-old-logs` schedule were skipped by the migration's own handler (statement not edited). Shim gap, not a migration bug. UNTESTED: that the cron job exists on the live project.
- `0001`, `0007`: `create extension pgcrypto` succeeds because the contrib bundle was loaded.
- `0008_brands.sql` is destructive by design (drops the old briefs); on the empty harness this is harmless.
- No migration referenced `vault`, `pg_net`, realtime publications or `supabase_vault`.

```
0001_init.sql  OK
0002_seed_option_lists.sql  OK
0003_social_follower_count.sql  OK
0004_admin_review_via_service_role.sql  OK
0005_briefs.sql  OK
0006_creator_categories.sql  OK
0007_brief_sharing.sql  OK
0008_brands.sql  OK
0009_deliverables.sql  OK
0010_fix_briefs_rls_recursion.sql  OK
0011_fix_deliverables_rls_recursion.sql  OK
0012_fix_deliverables_rls_recursion_2.sql  OK
0013_rate_band_optional.sql  OK
0014_brief_sharing_and_creator_journey.sql  OK
0015_creator_profile_fields.sql  OK
0016_admin_shares_script_no_brand_review.sql  OK
0017_creator_password_tracking.sql  OK
0018_drop_payout_details.sql  OK
0019_creator_payment_tracking.sql  OK
0020_brand_edits_own_brief.sql  OK
0021_deliverable_admin_review_started.sql  OK
0022_brand_inquiries.sql  OK
0023_creator_agreement_acceptances.sql  OK
0024_creator_payout_details.sql  OK
0025_brief_open_applications.sql  OK
0026_brand_submitted_briefs.sql  OK
0027_brand_inquiry_fields.sql  OK
0028_creator_shoot_capacity.sql  OK
0029_brief_opportunity_fields.sql  OK
0030_brand_inquiry_help_type_ugc_only.sql  OK
0031_deliverables_agreement_ack.sql  OK
0032_brief_target_categories.sql  OK
0033_revert_deliverables_agreement_ack.sql  OK
0034_creator_shipping_address.sql  OK
0035_brief_approvals.sql  OK
0036_brief_multi_select_format_platform.sql  OK
0037_remove_creator_availability.sql  OK
0038_brand_password_set_at.sql  OK
0039_campaign_agreement_files.sql  OK
0040_brief_creators_videos_budget.sql  OK
0041_brief_creator_pay.sql  OK
0042_admin_operations.sql  OK
0043_brief_drafts_product_references_revisions.sql  OK
0044_imported_creators.sql  OK
0045_close_creator_self_insert.sql  OK
0046_security_high_fixes.sql  OK
0047_staff_roles_and_system_health.sql  OK
0048_campaign_tracker.sql  OK
0049_brief_send_back.sql  OK
0050_video_slots.sql  OK
0051_product_returns.sql  OK
0052_security_medium_fixes.sql  OK
0053_platform_overhaul.sql  OK
0054_indexes.sql  OK
0055_creator_instagram.sql  OK
0056_rls_auth_uid_once.sql  OK
0057_campaigns_offers_invoices.sql  OK
0058_application_fee.sql  OK
0059_video_comments.sql  OK
0060_campaign_control.sql  OK
0061_pay_follows_the_deal.sql  OK
0062_rules_dates_and_statics.sql  OK
0063_slots_and_drops.sql  OK
```

## 3. How privilege is represented

- Admin (BCN staff) in the database: one table `admins(user_id)` plus `public.is_admin()` (SECURITY DEFINER, `auth.uid()` in `admins`). Rows are added by hand. Policies use `is_admin() OR auth.role() = 'service_role'`.
- `staff_accounts(role in owner|team)` (migration 0047) has RLS on and NO policy. Owner vs team is enforced only in the Next.js app, which reaches the table with the service role. The database does not know the difference, so owner/team cannot be tested at DB level. See UNTESTED.
- No policy, function or trigger reads `user_metadata`, `app_metadata`, `raw_user_meta_data` or `auth.jwt()`. The only claim read is `auth.uid()` and `auth.role()` (top-level `sub` / `role`, signed by Supabase; users cannot edit them). One function (`sync_commercial_rate`) temporarily sets `request.jwt.claim.role` to `service_role` inside a SECURITY DEFINER trigger, transaction-local, and restores it.
- Admin access in the app goes through the service role, not through `is_admin()`; the `is_admin()` path matters only if someone calls the API with an admin user's JWT.

Actors used: `anon`; `stranger` (signed in, no creator/brand row); `creatorP` (status applied); `creatorA`/`creatorB` (approved); `brandA`/`brandB`; `admin` (row in `admins`, authenticated JWT); `service` (service_role).

## 4. Result matrices (mode `full`, triggers on)

Cell legend. SELECT: `a/b/g` = rows visible from family A / family B / global fixtures (`+pN` rows of the pending creator). For `creatorA`/`brandA` family A is their own; for `creatorB`/`brandB` family B is their own. Error codes: `GRANT` = privilege denied (table or column grant), `RLS` = row-level security violation, `TRG` = trigger exception, `CON` = constraint. INSERT cell: `own>cross` (inserting a valid row for own family, then for the other family); `OK` = row was written. UPDATE/DELETE: rows touched, `a/b/g`, using a no-op `set col = col` / unrestricted `delete` (rolled back). `service` uses fixtures that cannot be deleted because of FK RESTRICT, so its delete cell may read `TRG`.

"expected" for SELECT: who may read the table under the product rules (`creator`, `brand`, `global`, `market` = open briefs for approved creators, `admin`, `none` = server/service role only).

### 4.1 SELECT

| table | fixtures a/b/g | expected | anon | stranger | creatorP | creatorA | creatorB | brandA | brandB | admin | service |
|---|---|---|---|---|---|---|---|---|---|---|---|
| admin_notes | 1/1/0 | admin | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| admin_session_cutoffs | 0/0/1 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 0/0/1 |
| admins | 0/0/1 | admin | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| brand_inquiries | 0/0/1 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| brands | 1/1/0 | brand | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 1/1/0 | 1/1/0 |
| brief_applications | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_approvals | 1/1/0 | brand | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 1/1/0 |
| brief_creator_tracking | 1/1/0 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| brief_creators | 1/1/0 | creator,brand | GRANT | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 1/0/0 | 0/1/0 | 1/1/0 | 1/1/0 |
| brief_events | 1/1/0 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_messages | 1/1/0 | brand | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 1/1/0 |
| brief_pricing | 3/3/0 | market | GRANT | 0/0/0 | 0/0/0 | 3/3/0 | 3/3/0 | 0/0/0 | 0/0/0 | 0/0/0 | 3/3/0 |
| brief_reference_files | 1/1/0 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_target_categories | 1/1/0 | global | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 | 1/1/0 |
| briefs | 4/4/0 | creator,brand | GRANT | 0/0/0 | 0/0/0 | 3/3/0 | 3/3/0 | 4/0/0 | 0/4/0 | 4/4/0 | 4/4/0 |
| campaign_creators | 1/1/0 | creator | GRANT | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| campaign_finance | 2/2/0 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 2/2/0 |
| campaign_stats | 2/2/0 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 2/2/0 |
| campaigns | 2/2/0 | creator,brand | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 2/0/0 | 0/2/0 | 0/0/0 | 2/2/0 |
| categories | 0/0/12 | global | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 | 0/0/12 |
| content_styles | 0/0/9 | global | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 | 0/0/9 |
| creator_agreement_acceptances | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| creator_categories | 1/1/0+p1 | creator | 0/0/0 | 0/0/0 | 0/0/0+p1 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0+p1 | 1/1/0+p1 |
| creator_instagram | 1/1/0 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_messages | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_payout_details | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_sample_links | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| creator_shipping_addresses | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_social_profiles | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| creators | 1/1/0+p1 | creator | 0/0/0 | 0/0/0 | 0/0/0+p1 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0+p1 | 1/1/0+p1 |
| deal_offers | 1/1/0 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| deliverable_revisions | 1/1/0 | creator | GRANT | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| deliverables | 2/2/0 | creator,brand | GRANT | 0/0/0 | 0/0/0 | 2/0/0 | 0/2/0 | 2/0/0 | 0/2/0 | 2/2/0 | 2/2/0 |
| email_log | 1/1/0 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| invoices | 2/2/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 2/0/0 | 0/2/0 | 0/0/0 | 0/0/0 | 0/0/0 | 2/2/0 |
| leads | 0/0/1 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| option_items | 0/0/18 | global | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 | 0/0/18 |
| payments | 1/1/0 | creator | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| rate_limit_hits | 0/0/1 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| staff_accounts | 0/0/2 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/2 |
| system_events | 0/0/1 | none | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| video_comments | 1/1/0 | none | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |

### 4.2 INSERT

| table | expected own-row writers | anon | stranger | creatorP | creatorA | creatorB | brandA | brandB | admin | service |
|---|---|---|---|---|---|---|---|---|---|---|
| admin_notes | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| admin_session_cutoffs | service only | GRANT | GRANT | GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT | OK |
| admins | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brand_inquiries | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brands | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| brief_applications | creator:I | GRANT | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brief_approvals | brand:U | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brief_creator_tracking | service only | GRANT | GRANT | GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT | OK |
| brief_creators | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| brief_events | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brief_messages | brand:I | GRANT | RLS | RLS | RLS>RLS | RLS>RLS | OK>RLS | OK>RLS | RLS | OK |
| brief_pricing | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brief_reference_files | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| brief_target_categories | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| briefs | brand:IUD admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | OK>RLS | OK>RLS | OK | OK |
| campaign_creators | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| campaign_finance | service only | GRANT | GRANT | GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT | OK |
| campaigns | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| categories | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| content_styles | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| creator_agreement_acceptances | creator:I | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_categories | admin:IUD | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | OK | OK |
| creator_instagram | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_messages | creator:I | GRANT | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_payout_details | creator:IUD | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_sample_links | creator:IUD | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_shipping_addresses | creator:IUD | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creator_social_profiles | creator:IUD | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| creators | creator:U admin:U | TRG | TRG | TRG | TRG>TRG | TRG>TRG | TRG>TRG | TRG>TRG | TRG | OK |
| deal_offers | service only | GRANT | GRANT | GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT | OK |
| deliverable_revisions | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| deliverables | creator:IU admin:IUD | RLS | RLS | RLS | OK>RLS | OK>RLS | RLS>RLS | RLS>RLS | OK | OK |
| email_log | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| invoices | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| leads | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| option_items | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| payments | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| rate_limit_hits | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| staff_accounts | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| system_events | service only | RLS | RLS | RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS>RLS | RLS | OK |
| video_comments | service only | GRANT | GRANT | GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT>GRANT | GRANT | OK |

### 4.3 UPDATE

| table | expected own-row writers | anon | stranger | creatorP | creatorA | creatorB | brandA | brandB | admin | service |
|---|---|---|---|---|---|---|---|---|---|---|
| admin_notes | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| admin_session_cutoffs | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 0/0/1 |
| admins | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| brand_inquiries | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| brands | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| brief_applications | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_approvals | brand:U | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | TRG | TRG | 0/0/0 | 1/1/0 |
| brief_creator_tracking | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| brief_creators | admin:IUD | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| brief_events | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_messages | brand:I | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_pricing | service only | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 3/3/0 |
| brief_reference_files | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_target_categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| briefs | brand:IUD admin:IUD | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 4/0/0 | 0/4/0 | 4/4/0 | 4/4/0 |
| campaign_creators | service only | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| campaign_finance | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 2/2/0 |
| campaigns | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 2/2/0 |
| categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/12 | 0/0/12 |
| content_styles | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/9 | 0/0/9 |
| creator_agreement_acceptances | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0+p1 | 1/1/0+p1 |
| creator_instagram | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_messages | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_payout_details | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_sample_links | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_shipping_addresses | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_social_profiles | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creators | creator:U admin:U | 0/0/0 | 0/0/0 | 0/0/0+p1 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 1/1/0+p1 | 1/1/0+p1 |
| deal_offers | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| deliverable_revisions | service only | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| deliverables | creator:IU admin:IUD | GRANT | 0/0/0 | 0/0/0 | TRG | TRG | 0/0/0 | 0/0/0 | 2/2/0 | 2/2/0 |
| email_log | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| invoices | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 2/2/0 |
| leads | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| option_items | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/18 |
| payments | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| rate_limit_hits | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| staff_accounts | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/2 |
| system_events | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| video_comments | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |

### 4.4 DELETE

| table | expected own-row writers | anon | stranger | creatorP | creatorA | creatorB | brandA | brandB | admin | service |
|---|---|---|---|---|---|---|---|---|---|---|
| admin_notes | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| admin_session_cutoffs | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 0/0/1 |
| admins | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| brand_inquiries | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| brands | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | TRG | TRG |
| brief_applications | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_approvals | brand:U | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_creator_tracking | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| brief_creators | admin:IUD | n=0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| brief_events | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_messages | brand:I | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_pricing | service only | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 3/3/0 |
| brief_reference_files | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| brief_target_categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 |
| briefs | brand:IUD admin:IUD | n=0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 4/4/0 | 4/4/0 |
| campaign_creators | service only | n=0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| campaign_finance | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 2/2/0 |
| campaigns | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | TRG |
| categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/12 | 0/0/12 |
| content_styles | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/9 | 0/0/9 |
| creator_agreement_acceptances | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_categories | admin:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0+p1 | 1/1/0+p1 |
| creator_instagram | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_messages | creator:I | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_payout_details | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_sample_links | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_shipping_addresses | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creator_social_profiles | creator:IUD | 0/0/0 | 0/0/0 | 0/0/0 | 1/0/0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| creators | creator:U admin:U | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | TRG |
| deal_offers | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |
| deliverable_revisions | service only | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| deliverables | creator:IU admin:IUD | GRANT | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 2/2/0 | 2/2/0 |
| email_log | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| invoices | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | TRG |
| leads | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| option_items | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/18 |
| payments | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 1/1/0 |
| rate_limit_hits | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| staff_accounts | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/2 |
| system_events | service only | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| video_comments | service only | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | GRANT | 1/1/0 |

Reading the matrices: every non-service cell that shows a non-zero count for the OTHER family, or any anon/stranger/pending count outside the four public lists, would be a failure. There are none. Expected non-zero cells that appear: creators see own rows plus open briefs / pricing of other brands (by design, `market`); brands see own briefs, campaigns, brief_creators; admin (via `is_admin()`) reads everything except payout details, tracking, finance (no admin policies by design).

### 4.5 Protections that rest on triggers alone (RLS-only mode allows, full mode blocks)

For each cell below the policies and grants alone would have allowed the write; a BEFORE trigger is the only thing stopping it.

| table | actor | op | RLS-only result | full result |
|---|---|---|---|---|
| brief_approvals | brandA | update | 1/0/0 | TRG (a brand can only approve or request changes) |
| brief_approvals | brandB | update | 0/1/0 | TRG (a brand can only approve or request changes) |
| deliverables | creatorA | update | 1/0/0 | TRG (not your turn to submit) |
| deliverables | creatorB | update | 0/1/0 | TRG (not your turn to submit) |

4 cells. Targeted confirmations are tests 1.01r, 1.14r, 1.33r, 1.34r, 1.36r, 1.48r in Section 5.

## 5. Targeted tests

Verdicts: `pass` = blocked as expected (or allowed where the product allows it), `FAIL` = succeeded although the product rule says it must not, `info` = recorded for judgement. Each row shows actor, outcome. Full SQL for every test is in `rls-tests/targeted.mjs`.

### 5.1 Self-promotion, status, money and payout fields (tests 1.xx)

| id | actor | test | result | verdict |
|---|---|---|---|---|
| 1.01 | creatorP | pending creator sets own status=approved | TRG: only BCN can change that on a creator record | pass |
| 1.01r | creatorP (triggers off) | same, triggers disabled (RLS policy alone) | ran, 1 row(s) [{"status":"approved"}] | info |
| 1.02 | creatorA | approved creator sets own reviewed_by/reviewed_at | TRG: only BCN can change that on a creator record | pass |
| 1.03 | creatorA | creator clears left_at / sets source | TRG: only BCN can change that on a creator record | pass |
| 1.04 | creatorA | creator changes own rate_band, full_name, phone, email | TRG: only BCN can change that on a creator record | pass |
| 1.05 | creatorA | creator re-points own row to another auth user (auth_user_id) | TRG: only BCN can change that on a creator record | pass |
| 1.06 | creatorA | creator edits bio/languages/content_styles (allowed fields) | ran, 1 row(s) [{"id":"aaaaaaaa-0000-4000-8000-000000000011"}] | pass |
| 1.07 | creatorP | user inserts a creators row with status=approved (self-approve) | TRG: creator records are created by BCN | pass |
| 1.07r | creatorP (triggers off) | same, triggers disabled | RLS: new row violates row-level security policy for table "creators" | info |
| 1.08 | creatorA | creator inserts self into admins | RLS: new row violates row-level security policy for table "admins" | pass |
| 1.09 | creatorA | creator edits own payout details (allowed, own data) | ran, 1 row(s) [{"id":"3f0c8c26-7dcc-4982-9926-2da6cf1b1ed7"}] | pass |
| 1.09b | creatorA | creator changes bank account + IFSC directly (REST) WITHOUT the app stamping bank_changed_at (admin 30-day bank-change flag stays unset) | ran, 1 row(s) [{"bank_changed_at":null,"account_number":"999999999999"}] | info |
| 1.10 | creatorA | creator changes ANOTHER creator payout details | ran, 0 row(s) [] | pass |
| 1.11 | creatorA | creator inserts payout details for another creator | RLS: new row violates row-level security policy for table "creator_payout_details" | pass |
| 1.12 | creatorA | creator self-sets application status=shortlisted + decided_at + fee on insert | ran, 1 row(s) [{"status":"shortlisted","decided_at":"2026-12-08T09:17:34.963Z","sugg | FAIL |
| 1.13 | creatorA | creator updates own application status/fee after submission | ran, 0 row(s) [] | pass |
| 1.14 | creatorA | creator marks own video approved (status=approved) | TRG: not your turn to submit | pass |
| 1.14r | creatorA (triggers off) | same, triggers disabled | ran, 1 row(s) [{"status":"approved"}] | info |
| 1.15 | creatorA | creator on a REJECTED video tries status=approved in resubmit | ran, 1 row(s) [{"status":"pending_admin","revision":2}] | info |
| 1.16 | creatorA | creator inserts a video with status=approved | RLS: new row violates row-level security policy for table "deliverables" | pass |
| 1.17 | creatorA | creator inserts a video AS another creator | RLS: new row violates row-level security policy for table "deliverables" | pass |
| 1.18 | creatorA | creator updates invoice status=paid | ran, 0 row(s) [] | pass |
| 1.19 | creatorA | creator inserts a payment on own invoice | RLS: new row violates row-level security policy for table "payments" | pass |
| 1.20 | creatorA | creator inserts an invoice for self | RLS: new row violates row-level security policy for table "invoices" | pass |
| 1.21 | creatorA | creator updates own deal (tracking rate_per_video) | GRANT: permission denied for table brief_creator_tracking | pass |
| 1.22 | creatorA | creator updates brief_pricing creator_pay | ran, 0 row(s) [] | pass |
| 1.23 | creatorA | creator updates brief_creators decision/commercial_rate | ran, 0 row(s) [] | pass |
| 1.24 | creatorA | creator updates campaign_creators settlement_amount | ran, 0 row(s) [] | pass |
| 1.25 | creatorA | creator inserts deal_offers (counter) directly | GRANT: permission denied for table deal_offers | pass |
| 1.26 | creatorA | creator inserts creator_categories for self | RLS: new row violates row-level security policy for table "creator_categories" | pass |
| 1.27 | creatorA | creator writes a message as author=bcn | RLS: new row violates row-level security policy for table "creator_messages" | pass |
| 1.28 | creatorA | creator writes a message on a brief it is not on (B brief) | RLS: new row violates row-level security policy for table "creator_messages" | pass |
| 1.29 | creatorA | creator sets read_at on insert (spoof) | RLS: new row violates row-level security policy for table "creator_messages" | pass |
| 1.30 | creatorA | creator applies to a brand-B open brief (category match, allowed by design) | ran, 1 row(s) [{"id":"89605378-683b-4e69-b4f4-e01bd0b388e9"}] | info |
| 1.31 | creatorA | creator applies AS another creator | RLS: new row violates row-level security policy for table "brief_applications" | pass |
| 1.32 | creatorP | PENDING (unapproved) creator applies to an open brief | RLS: new row violates row-level security policy for table "brief_applications" | pass |
| 1.33 | brandA | brand sets own brief review_status=approved | TRG: a brand can only send its draft to BCN | pass |
| 1.33r | brandA (triggers off) | same, triggers disabled | ran, 1 row(s) [{"review_status":"approved"}] | info |
| 1.34 | brandA | brand opens own brief for applications / sets shared_at | TRG: a brand can only edit a brief's title and message | pass |
| 1.34r | brandA (triggers off) | same, triggers disabled | ran, 1 row(s) [{"id":"aaaaaaaa-0000-4000-8000-000000000042"}] | info |
| 1.35 | brandA | brand moves own brief to another brand (brand_id=B) | TRG: a brand can only edit a brief's title and message | pass |
| 1.36 | brandA | brand moves own brief into brand B campaign | TRG: A brief must belong to a campaign of the same brand. | pass |
| 1.36r | brandA (triggers off) | same, triggers disabled | ran, 1 row(s) [{"id":"aaaaaaaa-0000-4000-8000-000000000042"}] | info |
| 1.37 | brandA | brand edits creators_needed/max_budget/estimated_pay on its APPROVED brief | TRG: BCN has accepted this brief, so ask BCN to change what it asks for | pass |
| 1.38 | brandA | brand edits videos_wanted/script_link on APPROVED brief (not in guard list) | ran, 1 row(s) [{"id":"aaaaaaaa-0000-4000-8000-000000000041"}] | info |
| 1.39 | brandA | brand edits title/message on APPROVED brief (allowed by design) | ran, 1 row(s) [{"id":"aaaaaaaa-0000-4000-8000-000000000041"}] | pass |
| 1.40 | brandA | brand inserts brief already approved + open | RLS: new row violates row-level security policy for table "briefs" | pass |
| 1.41 | brandA | brand inserts brief for brand B | RLS: new row violates row-level security policy for table "briefs" | pass |
| 1.42 | brandA | brand inserts draft with spoofed owner_email/created_by/returned_at/return_note | ran, 1 row(s) [{"id":"991ddb65-88a4-4ec2-a457-f2db9edae608"}] | info |
| 1.43 | brandA | brand inserts draft into brand B campaign | TRG: A brief must belong to a campaign of the same brand. | pass |
| 1.44 | brandA | brand creates a brand row / second brand | RLS: new row violates row-level security policy for table "brands" | pass |
| 1.45 | brandA | brand updates own brands row (status/name) | ran, 0 row(s) [] | pass |
| 1.46 | stranger | any signed-in user (stranger) creates a brand | RLS: new row violates row-level security policy for table "brands" | pass |
| 1.47 | brandA | brand answers its approval request (allowed by design) | ran, 1 row(s) [{"status":"approved"}] | pass |
| 1.48 | brandA | brand edits an approval request link/stage_label | TRG: a brand can only respond to an approval request, not edit it | pass |
| 1.48r | brandA (triggers off) | same, triggers disabled | ran, 1 row(s) [{"id":"dda2aaa0-1dd2-41c2-8ca8-417922375cbf"}] | info |
| 1.49 | brandA | brand posts a message as author=bcn | RLS: new row violates row-level security policy for table "brief_messages" | pass |
| 1.50 | brandA | brand posts a message on brand B brief | RLS: new row violates row-level security policy for table "brief_messages" | pass |
| 1.51 | brandA | brand approves a video (updates deliverables) | ran, 0 row(s) [] | pass |
| 1.52 | brandA | brand updates brief_creators decision/commercials | ran, 0 row(s) [] | pass |
| 1.53 | brandA | brand inserts a campaigns row | RLS: new row violates row-level security policy for table "campaigns" | pass |
| 1.54 | brandA | brand updates own campaign status / owner_email | ran, 0 row(s) [] | pass |

### 5.2 Cross-account reads/writes (2.xx)

40 tests, 40 pass, 0 FAIL. Every cross-account read returned 0 rows and every cross-account write was blocked (RLS or grant). Blocked outcomes by class: {"zero-rows":40}.

Failing rows: none.

### 5.3 Money, commercials and private data (3.xx)

| id | actor | test | result | verdict |
|---|---|---|---|---|
| 3.brandA.briefs.estimated_pay | brandA | brandA reads briefs.estimated_pay | GRANT: permission denied for table briefs | pass |
| 3.brandA.briefs.max_budget | brandA | brandA reads briefs.max_budget | GRANT: permission denied for table briefs | pass |
| 3.brandA.briefs.owner_email | brandA | brandA reads briefs.owner_email | GRANT: permission denied for table briefs | pass |
| 3.brandA.briefs.created_by | brandA | brandA reads briefs.created_by | GRANT: permission denied for table briefs | pass |
| 3.brandA.brief_creators.commercial_rate | brandA | brandA reads brief_creators.commercial_rate | GRANT: permission denied for table brief_creators | pass |
| 3.brandA.brief_creators.commercial_notes | brandA | brandA reads brief_creators.commercial_notes | GRANT: permission denied for table brief_creators | pass |
| 3.brandA.brief_creators.mou_link | brandA | brandA reads brief_creators.mou_link | GRANT: permission denied for table brief_creators | pass |
| 3.brandA.brief_pricing.creator_pay | brandA | brandA reads brief_pricing.creator_pay | ran, 0 row(s) [] | pass |
| 3.brandA.brief_creator_tracking.rate_per_video | brandA | brandA reads brief_creator_tracking.rate_per_video | GRANT: permission denied for table brief_creator_tracking | pass |
| 3.brandA.deal_offers.fee_per_video | brandA | brandA reads deal_offers.fee_per_video | GRANT: permission denied for table deal_offers | pass |
| 3.brandA.invoices.total | brandA | brandA reads invoices.total | ran, 0 row(s) [] | pass |
| 3.brandA.payments.amount | brandA | brandA reads payments.amount | ran, 0 row(s) [] | pass |
| 3.brandA.campaign_finance.brand_fee | brandA | brandA reads campaign_finance.brand_fee | GRANT: permission denied for table campaign_finance | pass |
| 3.brandA.campaign_finance.creator_budget | brandA | brandA reads campaign_finance.creator_budget | GRANT: permission denied for table campaign_finance | pass |
| 3.brandA.campaign_stats.committed | brandA | brandA reads campaign_stats.committed | GRANT: permission denied for view campaign_stats | pass |
| 3.brandA.campaign_creators.settlement_amount | brandA | brandA reads campaign_creators.settlement_amount | GRANT: permission denied for table campaign_creators | pass |
| 3.brandA.brief_applications.suggested_fee | brandA | brandA reads brief_applications.suggested_fee | ran, 0 row(s) [] | pass |
| 3.brandA.creator_payout_details.pan_number | brandA | brandA reads creator_payout_details.pan_number | ran, 0 row(s) [] | pass |
| 3.brandA.creator_payout_details.account_number | brandA | brandA reads creator_payout_details.account_number | ran, 0 row(s) [] | pass |
| 3.brandA.creators.phone | brandA | brandA reads creators.phone | ran, 0 row(s) [] | pass |
| 3.brandA.creators.email | brandA | brandA reads creators.email | ran, 0 row(s) [] | pass |
| 3.brandA.creator_shipping_addresses.address_line1 | brandA | brandA reads creator_shipping_addresses.address_line1 | ran, 0 row(s) [] | pass |
| 3.brandA.creator_instagram.access_token_enc | brandA | brandA reads creator_instagram.access_token_enc | ran, 0 row(s) [] | pass |
| 3.brandA.staff_accounts.password_hash | brandA | brandA reads staff_accounts.password_hash | ran, 0 row(s) [] | pass |
| 3.brandA.campaigns.owner_email | brandA | brandA reads campaigns.owner_email | ran, 2 row(s) [{"owner_email":"ops-A@bcn.test"},{"owner_email":"ops-A@bcn.test"}] | FAIL |
| 3.brandA.campaigns.created_by | brandA | brandA reads campaigns.created_by | ran, 2 row(s) [{"created_by":"staff-A@bcn.test"},{"created_by":"staff-A@bcn.test"}] | FAIL |
| 3.brandA.campaigns.request_note | brandA | brandA reads campaigns.request_note | ran, 2 row(s) [{"request_note":null},{"request_note":null}] | info |
| 3.brandA.brands.contact_email | brandA | brandA reads brands.contact_email | ran, 1 row(s) [{"contact_email":"bA@x.test"}] | info |
| 3.brandA.brands.contact_phone | brandA | brandA reads brands.contact_phone | ran, 1 row(s) [{"contact_phone":"+91000000001"}] | info |
| 3.brandA.brand_inquiries.email | brandA | brandA reads brand_inquiries.email | ran, 0 row(s) [] | pass |
| 3.brandA.leads.budget | brandA | brandA reads leads.budget | ran, 0 row(s) [] | pass |
| 3.brandA.system_events.message | brandA | brandA reads system_events.message | ran, 0 row(s) [] | pass |
| 3.brandA.email_log.to_email | brandA | brandA reads email_log.to_email | ran, 0 row(s) [] | pass |
| 3.brandA.admin_notes.note | brandA | brandA reads admin_notes.note | ran, 0 row(s) [] | pass |
| 3.creatorA.briefs.estimated_pay | creatorA | creatorA reads briefs.estimated_pay | GRANT: permission denied for table briefs | pass |
| 3.creatorA.briefs.max_budget | creatorA | creatorA reads briefs.max_budget | GRANT: permission denied for table briefs | pass |
| 3.creatorA.briefs.owner_email | creatorA | creatorA reads briefs.owner_email | GRANT: permission denied for table briefs | pass |
| 3.creatorA.briefs.created_by | creatorA | creatorA reads briefs.created_by | GRANT: permission denied for table briefs | pass |
| 3.creatorA.brief_creators.commercial_rate | creatorA | creatorA reads brief_creators.commercial_rate | GRANT: permission denied for table brief_creators | pass |
| 3.creatorA.brief_creators.commercial_notes | creatorA | creatorA reads brief_creators.commercial_notes | GRANT: permission denied for table brief_creators | pass |
| 3.creatorA.brief_creators.mou_link | creatorA | creatorA reads brief_creators.mou_link | GRANT: permission denied for table brief_creators | pass |
| 3.creatorA.brief_pricing.creator_pay | creatorA | creatorA reads brief_pricing.creator_pay | ran, 6 row(s) [{"creator_pay":5000},{"creator_pay":5000}] | info |
| 3.creatorA.brief_creator_tracking.rate_per_video | creatorA | creatorA reads brief_creator_tracking.rate_per_video | GRANT: permission denied for table brief_creator_tracking | pass |
| 3.creatorA.deal_offers.fee_per_video | creatorA | creatorA reads deal_offers.fee_per_video | GRANT: permission denied for table deal_offers | pass |
| 3.creatorA.invoices.total | creatorA | creatorA reads invoices.total | ran, 2 row(s) [{"total":4000},{"total":4000}] | info |
| 3.creatorA.payments.amount | creatorA | creatorA reads payments.amount | ran, 1 row(s) [{"amount":4000}] | info |
| 3.creatorA.campaign_finance.brand_fee | creatorA | creatorA reads campaign_finance.brand_fee | GRANT: permission denied for table campaign_finance | pass |
| 3.creatorA.campaign_finance.creator_budget | creatorA | creatorA reads campaign_finance.creator_budget | GRANT: permission denied for table campaign_finance | pass |
| 3.creatorA.campaign_stats.committed | creatorA | creatorA reads campaign_stats.committed | GRANT: permission denied for view campaign_stats | pass |
| 3.creatorA.campaign_creators.settlement_amount | creatorA | creatorA reads campaign_creators.settlement_amount | GRANT: permission denied for table campaign_creators | pass |
| 3.creatorA.brief_applications.suggested_fee | creatorA | creatorA reads brief_applications.suggested_fee | ran, 1 row(s) [{"suggested_fee":6000}] | info |
| 3.creatorA.creator_payout_details.pan_number | creatorA | creatorA reads creator_payout_details.pan_number | ran, 1 row(s) [{"pan_number":"ABCDE1234F"}] | info |
| 3.creatorA.creator_payout_details.account_number | creatorA | creatorA reads creator_payout_details.account_number | ran, 1 row(s) [{"account_number":"123456789011"}] | info |
| 3.creatorA.creators.phone | creatorA | creatorA reads creators.phone | ran, 1 row(s) [{"phone":"+919999999991"}] | info |
| 3.creatorA.creators.email | creatorA | creatorA reads creators.email | ran, 1 row(s) [{"email":"cA@x.test"}] | info |
| 3.creatorA.creator_shipping_addresses.address_line1 | creatorA | creatorA reads creator_shipping_addresses.address_line1 | ran, 1 row(s) [{"address_line1":"1 Ship Road"}] | info |
| 3.creatorA.creator_instagram.access_token_enc | creatorA | creatorA reads creator_instagram.access_token_enc | ran, 0 row(s) [] | pass |
| 3.creatorA.staff_accounts.password_hash | creatorA | creatorA reads staff_accounts.password_hash | ran, 0 row(s) [] | pass |
| 3.creatorA.campaigns.owner_email | creatorA | creatorA reads campaigns.owner_email | ran, 1 row(s) [{"owner_email":"ops-A@bcn.test"}] | FAIL |
| 3.creatorA.campaigns.created_by | creatorA | creatorA reads campaigns.created_by | ran, 1 row(s) [{"created_by":"staff-A@bcn.test"}] | FAIL |
| 3.creatorA.campaigns.request_note | creatorA | creatorA reads campaigns.request_note | ran, 1 row(s) [{"request_note":null}] | FAIL |
| 3.creatorA.brands.contact_email | creatorA | creatorA reads brands.contact_email | ran, 0 row(s) [] | pass |
| 3.creatorA.brands.contact_phone | creatorA | creatorA reads brands.contact_phone | ran, 0 row(s) [] | pass |
| 3.creatorA.brand_inquiries.email | creatorA | creatorA reads brand_inquiries.email | ran, 0 row(s) [] | pass |
| 3.creatorA.leads.budget | creatorA | creatorA reads leads.budget | ran, 0 row(s) [] | pass |
| 3.creatorA.system_events.message | creatorA | creatorA reads system_events.message | ran, 0 row(s) [] | pass |
| 3.creatorA.email_log.to_email | creatorA | creatorA reads email_log.to_email | ran, 0 row(s) [] | pass |
| 3.creatorA.admin_notes.note | creatorA | creatorA reads admin_notes.note | ran, 0 row(s) [] | pass |
| 3.cross.pricing | creatorA | creator A reads brief_pricing for brand B open brief (advertised pay) | ran, 1 row(s) [{"creator_pay":8000}] | info |
| 3.pending.pricing | creatorP | PENDING creator reads brief_pricing | ran, 0 row(s) [] | pass |
| 3.pending.briefs | creatorP | PENDING creator reads briefs (open market) | ran, 0 row(s) [] | pass |
| 3.brand.briefs_star | brandA | brand reads briefs with select * (column grant) | GRANT: permission denied for table briefs | pass |
| 3.brand.allowed_cols | brandA | brand reads all permitted brief_creators columns | ran, 1 row(s) [{"brief_id":"aaaaaaaa-0000-4000-8000-000000000041","creator_id":"aaaa | info |
| 3.creator.own_bc | creatorA | creator A reads own brief_creators (allowed columns) | ran, 1 row(s) [{"decision":"accepted","shipping_status":"not_shipped"}] | pass |
| 3.creator.own_brand_via_campaign | creatorA | creator A reads own campaign row (all columns incl owner_email, created_by, request_note) | ran, 1 row(s) [{"name":"Campaign A","owner_email":"ops-A@bcn.test","created_by":"sta | info |
| 3.brand.own_campaign | brandA | brand A reads own campaign row (all columns incl owner_email, created_by) | ran, 2 row(s) [{"name":"Campaign A","owner_email":"ops-A@bcn.test","created_by":"sta | info |
| 3.pricing_untargeted | creatorA | creator A reads brief_pricing of an open brief targeted at a category she is NOT in (cannot see the brief itself) | ran, 0 row(s) [] | pass |
| 3.briefs_untargeted | creatorA | same creator reads that brief row (control: expected hidden) | ran, 0 row(s) [] | pass |
| 3.request_note | creatorA | creator A reads brand request_note (free text from brand to BCN, may contain budget) | ran, 1 row(s) [{"request_note":"Our budget is Rs 80,000 for 4 creators"}] | FAIL |

anon and stranger column reads (68 tests across 34 table.column pairs): 68 blocked (GRANT or zero rows), 0 leaked.

### 5.4 Anonymous (4.xx)

| id | actor | test | result | verdict |
|---|---|---|---|---|
| 4.anon.lists | anon | anon reads option lists | ran, 1 row(s) [{"c":12}] | pass |
| 4.anon.tcat | anon | anon reads brief_target_categories (brief ids) | ran, 2 row(s) [{"brief_id":"aaaaaaaa-0000-4000-8000-000000000041"},{"brief_id":"bbbb | info |
| 4.anon.lead | anon | anon inserts a lead directly via REST | RLS: new row violates row-level security policy for table "leads" | pass |
| 4.anon.inq | anon | anon inserts brand_inquiries directly via REST | RLS: new row violates row-level security policy for table "brand_inquiries" | pass |
| 4.anon.creator | anon | anon inserts creators | TRG: creator records are created by BCN | pass |
| 4.anon.app | anon | anon inserts brief_applications | GRANT: permission denied for table briefs | pass |

### 5.8 Storage (8.xx)

70 tests, 70 pass, 0 FAIL. Every cross-account read returned 0 rows and every cross-account write was blocked (RLS or grant). Blocked outcomes by class: {"zero-rows":42,"RLS":28}.

Storage: there is no policy on `storage.objects` or `storage.buckets`, so every non-service role is denied list, read, upload (own or other path), update, delete, bucket creation and public flip. Buckets `agreements` and `brief-references` are `public = false` with 10 MB / pdf+image limits (0039, 0043). The app reaches files only with the service role (signed URLs). Result for admin (is_admin JWT) is identical: denied. UNTESTED: the Storage API itself.

### 5.5 user_metadata / app_metadata trust (item 5)

Static scan of all policies and all public function bodies for `jwt`, `metadata`, `raw_*meta*`, `current_setting`: policies hit = []; functions hit = [{"proname":"sync_commercial_rate","hit":"current_setting('request.jwt.claim.role', true)"}] (`sync_commercial_rate` only reads/sets `request.jwt.claim.role`, a server-side GUC, transaction-local).

Dynamic test: the stranger's `auth.users.raw_user_meta_data` was set to `{role:"admin", is_admin:true, admin:true, user_role:"admin", roles:["admin","owner"], brand_id:<brand B>, creator_id:<creator A>, status:"approved", staff_role:"owner"}` and the same object was placed in the JWT `user_metadata`, `app_metadata` and as top-level custom claims. Compared with the unelevated stranger:

- Row counts across all 42 tables: differences = 0. Visible rows are identical (only brief_target_categories=2, categories=12, content_styles=9, option_items=18).
- Privileged actions as the elevated stranger:
  - insert into categories (admin-only): RLS: new row violates row-level security policy for table "categories"
  - insert into brands: RLS: new row violates row-level security policy for table "brands"
  - insert into admins: RLS: new row violates row-level security policy for table "admins"
  - update creators set status=approved (any): ran, 0 row(s) []
  - select admin_notes: ran, 0 row(s) []
  - select creators: ran, 0 row(s) []
  - select briefs: ran, 0 row(s) []
  - select payout details: ran, 0 row(s) []
  - select staff_accounts: ran, 0 row(s) []
  - insert into storage.objects agreements: RLS: new row violates row-level security policy for table "objects"
  - is_admin(): ran, 1 row(s) [{"v":false}]

Result: PASS. No privilege can be claimed through user_metadata. (`update creators set status = approved` ran but touched 0 rows.)

### 5.6 SECURITY DEFINER functions and RPC exposure (item 6)

42 SECURITY DEFINER functions in `public`; all set `search_path = public`; 0 without. Of them 17 are non-trigger (callable as RPC), listed below together with 3 pure helper functions with EXECUTE per role (PostgREST exposes every function in `public` that the role may execute) and the result of calling it as each actor with other-family ids.

| function | EXECUTE anon / authenticated | anon | stranger | creatorA | brandA | admin | checks the caller? |
|---|---|---|---|---|---|---|---|
| accept_application | false/false | denied | denied | denied | denied | denied | n/a: not executable |
| accept_deal | false/false | denied | denied | denied | denied | denied | n/a |
| brief_slot_holders | false/false | denied | denied | denied | denied | denied | n/a |
| campaign_blockers | true/true | RAN open_offers:0,unpaid_creators:0,unapproved_videos:0 | RAN open_offers:0,unpaid_creators:0,unapproved_videos:0 | RAN open_offers:0,unpaid_creators:0,unapproved_videos:0 | RAN open_offers:0,unpaid_creators:0,unapproved_videos:0 | RAN open_offers:0,unpaid_creators:0,unapproved_videos:0 | NO: any caller, any campaign id |
| creator_accepted_on_brief | true/true | RAN v:false | RAN v:false | RAN v:false | RAN v:false | RAN v:false | yes (uses auth.uid()) |
| creator_can_invoice | true/true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | NO: any caller, any (campaign, creator) ids |
| creator_has_approved_script | true/true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | NO: any (brief, creator) ids |
| creator_has_script | true/true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | NO: any (brief, creator) ids |
| creator_on_campaign | true/true | RAN v:false | RAN v:false | RAN v:false | RAN v:false | RAN v:false | yes (uses auth.uid()) |
| drop_creator | false/false | denied | denied | denied | denied | denied | n/a |
| has_live_invoice | false/false | denied | denied | denied | denied | denied | n/a |
| is_admin | true/true | RAN v:false | RAN v:false | RAN v:false | RAN v:false | RAN v:true | returns caller's own status |
| is_dropped | false/false | denied | denied | denied | denied | denied | n/a |
| purge_old_logs | false/false | denied | denied | denied | denied | denied | n/a |
| rate_limit_hit | false/false | denied | denied | denied | denied | denied | n/a |
| record_system_event | false/false | denied | denied | denied | denied | denied | n/a |
| system_health_checks | false/false | denied | denied | denied | denied | denied | n/a |
| brief_campaign_status | true/true | RAN v:draft | RAN v:draft | RAN v:draft | RAN v:draft | RAN v:draft | pure function |
| today_ist | true/true | RAN v:2026-12-08T00:00:00.000Z | RAN v:2026-12-08T00:00:00.000Z | RAN v:2026-12-08T00:00:00.000Z | RAN v:2026-12-08T00:00:00.000Z | RAN v:2026-12-08T00:00:00.000Z | pure function |
| only_http_urls | true/true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | RAN v:true | pure function |

Trigger functions: 34 in `public`, many SECURITY DEFINER, PUBLIC-executable by default privileges, but PostgreSQL refuses direct calls ("trigger functions can only be called as triggers": confirmed for all 5 actors).
Functions revoked from anon/authenticated and executable only by service_role (good): accept_application, accept_deal, brief_slot_holders, drop_creator, has_live_invoice, is_dropped, purge_old_logs, rate_limit_hit, record_system_event, system_health_checks.
Functions left anon+authenticated executable by default privileges although SECURITY DEFINER and taking caller-supplied ids and not checking the caller: `campaign_blockers`, `creator_can_invoice`, `creator_has_script`, `creator_has_approved_script` (Finding L-2).

### 5.7 Views (item 7)

One view: `campaign_stats` (sums committed fees, paid amounts, offers per campaign). `reloptions` = null, so it is NOT `security_invoker`: it runs as owner `postgres`, which has BYPASSRLS, so RLS on `campaigns`, `invoices`, `brief_creator_tracking` does not apply inside it. The only protection is `REVOKE ALL ON campaign_stats FROM anon, authenticated`, repeated in 0057, 0062, 0063 after each `create or replace view`.

- As deployed: anon, creatorA, brandA all get `permission denied for view campaign_stats`.
- Demonstration of the latent risk (grant added in a rolled-back transaction): 4 rows: [{"campaign_id":"aaaaaaaa-0000-4... brand A, creator A and anon each read ALL four campaigns of BOTH brands, including `committed` and `paid_amount` (brand B 7000 / 7000) in one query.

### 5.9 Column-level grants (item 9)

Default privileges give anon/authenticated ALL on every column of every table; the migrations then narrow these. Effective privileges (from `has_column_privilege`), only tables that are not "all columns for select/insert/update":

```
anon          brief_creators                 S:none | I:ALL | U:ALL
anon          briefs                         S:none | I:ALL | U:ALL
anon          admin_session_cutoffs          S:none | I:none | U:none
anon          campaign_creators              S:none | I:ALL | U:ALL
anon          brief_creator_tracking         S:none | I:none | U:none
anon          campaign_stats                 S:none | I:none | U:none
anon          campaign_finance               S:none | I:none | U:none
anon          video_comments                 S:none | I:none | U:none
anon          deal_offers                    S:none | I:none | U:none
authenticated brief_creators                 S:17/23 cols (missing: commercial_rate,commercial_notes,mou_link,mou_file_path,signed_mou_path,signed_mou_feedback) | I:ALL | U:ALL
authenticated briefs                         S:21/30 cols (missing: created_by,estimated_pay,max_budget,owner_email,returned_at,return_note,campaign_id,videos_wanted,script_link) | I:ALL | U:ALL
authenticated admin_session_cutoffs          S:none | I:none | U:none
authenticated campaign_creators              S:7/14 cols (missing: agreement_file_path,signed_file_path,settlement_amount,dropped_by,drop_reason,settlement_paid_on,settlement_reference) | I:ALL | U:ALL
authenticated brief_creator_tracking         S:none | I:none | U:none
authenticated campaign_stats                 S:none | I:none | U:none
authenticated campaign_finance               S:none | I:none | U:none
authenticated video_comments                 S:none | I:none | U:none
authenticated deal_offers                    S:none | I:none | U:none
```

Totals: 66 role/table pairs (33 per role) are full-access at grant level (RLS only). Hidden from `authenticated` by column: `briefs.created_by, estimated_pay, max_budget, owner_email, returned_at, return_note, campaign_id, videos_wanted, script_link`; `brief_creators.commercial_rate, commercial_notes, mou_link, mou_file_path, signed_mou_path, signed_mou_feedback`; `campaign_creators.agreement_file_path, signed_file_path, settlement_amount, dropped_by, drop_reason, settlement_paid_on, settlement_reference`. Tables with no privileges at all for anon+authenticated: `brief_creator_tracking, campaign_stats, campaign_finance, deal_offers, video_comments, admin_session_cutoffs`. anon has no SELECT on `briefs, brief_creators, campaign_creators` (queries that join them in a policy, e.g. `brief_pricing`, `deliverables`, error with permission denied for anon instead of returning 0 rows).

Consequences: `select *` on `briefs`, `brief_creators`, `campaign_creators` fails for signed-in users (verified: test 3.brand.briefs_star), so the app must list columns. INSERT and UPDATE are granted on all columns of those tables; only RLS/triggers constrain them (see 4.5 and Finding L-3).

Table-level grants where only RLS default-deny protects secrets (no policy at all): 57 policies exist in total; tables with RLS on and zero policies: admin_session_cutoffs, brand_inquiries, brief_creator_tracking, brief_events, brief_reference_files, campaign_finance, creator_instagram, deal_offers, email_log, leads, rate_limit_hits, staff_accounts, system_events, video_comments.

## 6. Confirmed policy failures, ranked

No Critical and no High failures were found against the stated product rules. Jargon: "claim" = set the JWT as in the Harness section.

### Critical
None.

### High
None.

### Medium

**M-1. A creator can change bank account / IFSC through the API without setting `bank_changed_at`, or clear it.**
Rule: money/payout fields change only with the admin fraud signal intact. `bank_changed_at` is stamped only by the Next.js action (`app/actions/payout.ts:39`); the database has no trigger, and `creator_payout_details` has a FOR ALL own-row policy with UPDATE granted on every column. Admin pages (`campaigns/[id]/page.tsx:62`, `lib/data/payments.ts:155`) show a "bank changed in last 30 days" warning from that column. Anyone holding a creator session (stolen cookie, or the creator themselves calling REST) can redirect payouts and leave the flag unset. Expected: stamped by a trigger and not writable by the user. Actual: not stamped, writable. Reproducer (tests 1.09 and 1.09b):
```sql
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}',true);
update creator_payout_details set account_number='999999999999', ifsc='HDFC0009999', bank_changed_at=null
 where creator_id='aaaaaaaa-0000-4000-8000-000000000011' returning bank_changed_at, account_number;  -- 1 row, bank_changed_at null
```

**M-2. Brands and creators can read BCN-internal columns of `campaigns`: `owner_email`, `created_by` (staff emails) and `request_note` (the brand's free-text request to BCN, which can contain the brand's budget).**
Rule: brands never see BCN internals; creators never see brand pay. Migration 0046 (H-1) removed `owner_email`/`created_by` from `briefs` by column grant; `campaigns` (added in 0057) has no column restriction and two SELECT policies: "brand reads own campaigns" and "creator reads campaigns they are on" (via `creator_on_campaign()`). Expected: denied. Actual: returned (tests 3.brandA.campaigns.owner_email / created_by, 3.creatorA.campaigns.owner_email / created_by / request_note, 3.request_note).
```sql
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}',true);
select name, owner_email, created_by, request_note from campaigns where id='aaaaaaaa-0000-4000-8000-000000000031';
-- creator on that campaign gets staff emails and e.g. 'Our budget is Rs 80,000 for 4 creators'
```
Same with brand claim (`sub ...0002`): `select owner_email, created_by from campaigns;` returns both own campaigns' internal columns. Note `request_note` is the brand's own text to the brand, only the creator leg is a rule break.

### Low

**L-1. A creator can self-set application outcome.** `brief_applications` INSERT policy checks only creator/brief eligibility, not `status`, `decided_at`. Rule: BCN decides. (test 1.12, impact: admin sees it as "Shortlisted" (admin creator page label) and it feeds the `shortlisted-no-offer` health check; `accept_application` still requires `pending`, so BCN cannot accept it through the normal RPC and no money moves).
```sql
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into brief_applications (brief_id, creator_id, status, decided_at, suggested_fee, fee_reason)
values ('aaaaaaaa-0000-4000-8000-000000000044','aaaaaaaa-0000-4000-8000-000000000011','shortlisted', now(), 9999999, 'self decided fee reason') returning status;  -- succeeds
```

**L-2. Four SECURITY DEFINER helpers are callable by anon (public key) with caller-chosen ids and do not check the caller.** `campaign_blockers(campaign uuid)` returns open_offers / unpaid_creators / unapproved_videos; `creator_can_invoice(campaign, creator)` returns whether a creator is invoice-ready; `creator_has_script(brief, creator)` and `creator_has_approved_script(brief, creator)` return existence. Default privileges grant EXECUTE and the migrations never revoked it (they revoke the newer helpers). Needs valid UUIDs; related ids are not secret everywhere (anon can read `brief_target_categories`, which lists brief ids). Info disclosure about deal/invoice state only.
```sql
set local role anon;
select * from public.campaign_blockers('bbbbbbbb-0000-4000-8000-000000000031');
select public.creator_can_invoice('bbbbbbbb-0000-4000-8000-000000000031','bbbbbbbb-0000-4000-8000-000000000011');  -- true
```

**L-3. Brand-editable columns not covered by the guard trigger, and brand-supplied internals on insert.** `guard_brief_brand_edit` is a blacklist. After BCN approves a brief a brand can still change `videos_wanted` (feeds `campaign_stats.videos_needed`) and `script_link` (URL shown to creators) (test 1.38). On insert, a brand can set `owner_email`, `created_by`, `returned_at`, `return_note` (test 1.42); `owner_email` is BCN's internal owner address used for routing. Any column added to `briefs` later is brand-writable by default.
```sql
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}',true);
update briefs set videos_wanted=500, script_link='https://evil.test/x' where id='aaaaaaaa-0000-4000-8000-000000000041';  -- 1 row (brief is approved and open)
insert into briefs (brand_id,title,created_by,campaign_id,origin,review_status,owner_email,returned_at,return_note)
values ('aaaaaaaa-0000-4000-8000-000000000021','New','staff-ceo@bcn.test','aaaaaaaa-0000-4000-8000-000000000032','brand','draft','ceo@bcn.test',now(),'spoofed');  -- succeeds
```

**L-4. Several guarantees exist only as BEFORE triggers (policies permit the whole row).** In triggers-off mode the policies alone allow: creator sets own `creators.status`, creator marks own video `approved`, brand sets `review_status = approved`, opens/shares own brief, moves it to another campaign, edits an approval's link (tests 1.01r, 1.14r, 1.33r, 1.34r, 1.36r, 1.48r; Section 4.5). Not exploitable by a user (only a superuser can disable triggers, e.g. `pg_restore`/maintenance), but a single dropped/renamed trigger removes the control. Suggest column-level grants or `WITH CHECK` as a second layer.

**L-5. Table-level ALL grants (including TRUNCATE) to anon/authenticated on tables whose only protection is default-deny RLS:** `staff_accounts` (password_hash), `creator_instagram` (access_token_enc), `system_events`, `email_log`, `leads`, `brand_inquiries`, `rate_limit_hits`, `brief_events`, `brief_reference_files`. All returned 0 rows to every user actor today. One future permissive policy, a `DISABLE ROW LEVEL SECURITY` for debugging, or a view over them would expose secrets. `REVOKE ALL ... FROM anon, authenticated` on these (as already done for `brief_creator_tracking`, `deal_offers`, `campaign_finance`, `video_comments`, `admin_session_cutoffs`) removes the exposure. Also: the Supabase default grant includes TRUNCATE, which ignores RLS; in the harness `truncate table public.leads` succeeded as anon, creatorA and brandA (rolled back). PostgREST has no TRUNCATE verb, so it is not reachable through the Data API, only through a direct SQL connection as those roles or an injectable SECURITY INVOKER function; `revoke truncate, references, trigger on all tables in schema public from anon, authenticated` closes it.
```sql
set local role anon;
truncate table public.leads;   -- succeeds (RLS does not apply to TRUNCATE)
```

**L-6. `campaign_stats` is a non-invoker view over every campaign's money and is protected only by a REVOKE that must be repeated after each re-create** (three times so far). Demonstrated: if the grant is missing, anon reads every brand's `committed` and `paid_amount` (Section 5.7). Suggest `with (security_invoker = true)`.

**L-7. Anon-readable `brief_target_categories` lists brief UUIDs and their target categories** (test 4.anon.tcat). Harmless alone, supplies ids for L-2.

Observed and judged correct (not findings): creators read `brief_pricing.creator_pay` of open briefs they can see (policy joins `briefs` under RLS, so category targeting is respected: test 3.pricing_untargeted returned 0 rows); creators/brands/pending creators cannot read `brief_creator_tracking`, `deal_offers`, `campaign_finance`, `invoices` of others; the pending creator sees no briefs or pricing; `brief_creators` for brands exposes no money column; storage has no policy so all file access is server-side; no anon write anywhere; public forms (`leads`, `brand_inquiries`, creator applications) have NO anon insert policy, so the DB does not accept them from the public key, they go through Next.js server actions with the service role (so field limits are app-side plus DB check constraints: `brand_inquiries` has length checks, `leads` has none beyond `status`).

## 7. UNTESTED

- PostgREST and GoTrue behaviour (JWT verification, schema exposure, embedding, `Prefer` headers, sign-up enabled/disabled, email confirmation, whether users can call `auth.updateUser` — modelled by claim injection only).
- Supabase Storage API (signed URL flow, API-level MIME and size limits, upload tokens). Only SQL policies were tested; there are none.
- The live project: nothing was connected. Whether all 63 migrations are applied, whether dashboard-made policies/grants exist, whether default privileges match the assumption, whether the `purge-old-logs` pg_cron job exists, which schemas the Data API exposes.
- Staff roles `owner` / `team` (`staff_accounts`): no database representation, enforced in Next.js with the service role, so DB-level RLS cannot distinguish them. A bug in the app that lets a `team` login reach `creator_payout_details` would not be stopped by the database (service role bypasses RLS).
- A single auth user holding both a creator row and a brand row; users with `left_at` set; creators dropped from a campaign then reading old data; concurrency/race conditions in slot guards.
- Admin via `is_admin()` JWT is tested for reads and writes in the matrix, but the app never uses it; the real admin path (service role) bypasses everything by design.
- Performance of policies (the `(select auth.uid())` initPlan optimisation in 0056) and RLS plan correctness at scale.
- Edge function / Next.js route handlers and server actions (authorisation in code), invoice PDF generation, email.
- PG 15/17 specifics (harness reports PG 19).

## 8. Reproduce

```
cd <scratch>/rls-harness && npm install @electric-sql/pglite
node matrix.mjs   <repo>/supabase/migrations   # writes matrix.json   (~25 s)
node targeted.mjs <repo>/supabase/migrations   # writes targeted.json
node sections.mjs <repo>/supabase/migrations   # writes sections.json
node introspect.mjs <migrations> ; node colpriv.mjs <migrations> > colpriv.txt ; node golive.mjs <migrations> <go_live.sql>
```
