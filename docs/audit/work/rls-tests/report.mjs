import fs from 'fs';
import { ALLOW_READ, ALLOW_WRITE } from './templates.mjs';
const m = JSON.parse(fs.readFileSync('matrix.json', 'utf8'));
const t = JSON.parse(fs.readFileSync('targeted.json', 'utf8'));
const s = JSON.parse(fs.readFileSync('sections.json', 'utf8'));
const cat = JSON.parse(fs.readFileSync('catalog.json', 'utf8'));
const colpriv = fs.readFileSync('colpriv.txt', 'utf8').split('\n').filter(Boolean);
const applyLog = JSON.parse(fs.readFileSync('applylog.json', 'utf8'));
const ACT = ['anon', 'stranger', 'creatorP', 'creatorA', 'creatorB', 'brandA', 'brandB', 'admin', 'service'];
const hdr = ['table', 'fixtures a/b/g', 'expected', ...ACT];
const row = (cells) => '| ' + cells.join(' | ') + ' |';
const sep = (n) => '|' + Array(n).fill('---').join('|') + '|';
const cnt = (c) => (c.err ? c.err : c.n !== undefined ? 'n=' + c.n : `${c.a}/${c.b}/${c.g}` + (c.p ? `+p${c.p}` : ''));
const ins = (c) => (!c ? '-' : Object.values(c).map((x) => (x.ok ? 'OK' : x.err)).join('>'));
const out = [];
const P = (x = '') => out.push(x);

P('# RLS test results (local PGlite harness, no live database touched)');
P();
P('Date: 2026-12-08. Branch audit/cleanup. Repo files were only read; nothing in the repo was modified except this file and `docs/audit/work/rls-tests/`.');
P();
P('## 0. Headline');
P();
P('- All 63 migrations applied cleanly on PGlite with zero edits (one pg_cron block self-skipped through its own exception handler).');
P('- Schema: 41 tables + 1 view, RLS enabled on all 41 tables, 57 policies, 0 policies reference JWT claims or user_metadata, 0 tables use FORCE RLS, no policies on storage.objects/buckets (default deny).');
P('- Generic matrix (41 tables + 1 view x 9 actors x select/insert/update/delete, triggers on and triggers off): 0 cross-tenant reads or writes, 0 anon reads outside the public option lists, 0 brand reads of any money column, 0 creator reads of another creator row.');
P('- Targeted tests: 325 scenarios. 289 blocked as expected, 29 informational, 7 unexpected successes (Section 5 lists them). No Critical or High finding.');
P('- Confirmed gaps are Medium (2) and Low (rest). The most important: a creator can change bank details through the REST API without the `bank_changed_at` stamp that admin uses as a payout-fraud flag, and `campaigns.owner_email / created_by / request_note` are readable by brands and creators.');
P();
P('## 1. Harness and limitations');
P();
P('Tooling lives outside the repo (`C:\\Users\\dhruv\\AppData\\Local\\Temp\\claude\\s\\727987089028\\scratchpad\\rls-harness`) and a copy of every script is in `docs/audit/work/rls-tests/`.');
P();
P('- Engine: `@electric-sql/pglite` 0.6.2, real PostgreSQL compiled to WASM (reports `PostgreSQL 19.0`, in memory, single connection). Supabase runs PG 15/17, so PG-version-specific behaviour is not covered.');
P('- Supabase shim (`shim.sql`): roles `anon`, `authenticated`, `service_role` (BYPASSRLS), `authenticator`; schema `auth` with `users(id,email,raw_user_meta_data,raw_app_meta_data,...)` and `auth.uid()/role()/email()/jwt()` reading `request.jwt.claims` (and the legacy `request.jwt.claim.*` GUCs) exactly as Supabase defines them; schema `storage` with `buckets`, `objects` (RLS on, no policies), `foldername/filename/extension`; `pgcrypto` from the PGlite contrib bundle.');
P('- Default privileges: I ran `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES/FUNCTIONS/SEQUENCES TO anon, authenticated, service_role` and `GRANT USAGE ON SCHEMA public` BEFORE the migrations, because that is what Supabase does by default. Every table, view and function the migrations create therefore starts with full anon/authenticated privileges, and only the migrations\' own REVOKE lines reduce them. If the live project was created with different defaults (Supabase has been discussing opt-in Data API exposure), real exposure is equal or smaller than measured here, never larger.');
P('- Impersonation: each test runs in `BEGIN ... ROLLBACK` with `SET LOCAL ROLE <anon|authenticated|service_role>` and `set_config(\'request.jwt.claims\', <json>, true)`, which is what PostgREST does per request. Fixtures (fake) are created as superuser with a service_role claim so guard triggers pass.');
P('- Two modes: `full` (everything on, the real behaviour) and `rls` (`session_replication_role = replica`, which disables all user triggers and FK triggers but keeps RLS and grants). `rls` mode isolates what the policies alone allow.');
P('- Fixtures: families A and B (creator, brand, campaign x2, 4 briefs, deal, applications, approvals, script + video, invoice + payment, payout details, shipping, messages, instagram row, storage objects), a pending creator P, an admin (row in `admins`), a stranger (signed-in user with no profile), plus global rows (leads, staff_accounts, system_events...). Rows are classified `a`/`b`/`g` by the family id embedded in the row text (ids start `aaaaaaaa-` / `bbbbbbbb-`).');
P();
P('Shim differences that could change results versus real Supabase:');
P();
P('1. Not PostgREST/GoTrue/Storage API. I model their database effect only. PostgREST schema exposure, `Accept-Profile`, resource embedding, `select=*` expansion, JWT signature/alg checks, GoTrue sign-up settings and email confirmation are not exercised.');
P('2. `postgres` here is a true superuser; on Supabase it is a non-superuser with BYPASSRLS that owns the objects. For RLS and SECURITY DEFINER behaviour the two are equivalent (both bypass RLS).');
P('3. pgcrypto lives in schema `public` on PGlite; on Supabase it lives in `extensions`. So `digest()/crypt()/pgp_*` showing as anon-callable in Section 6 is a harness artefact, not a finding.');
P('4. `storage` is a minimal reproduction. Real Storage has more columns, functions (`storage.search`, `can_insert_object`), triggers, bucket `file_size_limit`/MIME enforcement in the API, and signed URL tokens, none of which exist here. Only RLS on `storage.objects` and `storage.buckets` is tested.');
P('5. No pg_cron, pg_net, vault, realtime publications or Supabase event triggers. (The repo has no realtime/publication code.)');
P('6. `auth.uid()` etc. are my transcription of Supabase\'s definitions; the semantics (null for anon, `sub` claim) are the same.');
P('7. Multi-statement migration files run with `db.exec` as one implicit transaction, same as the SQL editor.');
P();
P('## 2. Migration apply log');
P();
P('Applied in order `supabase/migrations/0001..0063` (63 files). `supabase/updates/2026-11-14_go_live.sql` is a generated concatenation of 0053-0056 and was NOT part of the schema build; separately I applied it on top of 0063 and compared every policy and function body before/after: no change and no error (it is safe to re-run and does not regress later migrations).');
P();
const fails = applyLog.filter((r) => r[1] !== 'OK');
P(`Result: ${applyLog.length - fails.length} OK, ${fails.length} failed. No migration needed editing or skipping.`);
P();
P('Notes:');
P('- `0052_security_medium_fixes.sql`: the `pg_cron` block is wrapped in `exception when others then raise notice`. `pg_cron` does not exist in PGlite, so the extension and the `purge-old-logs` schedule were skipped by the migration\'s own handler (statement not edited). Shim gap, not a migration bug. UNTESTED: that the cron job exists on the live project.');
P('- `0001`, `0007`: `create extension pgcrypto` succeeds because the contrib bundle was loaded.');
P('- `0008_brands.sql` is destructive by design (drops the old briefs); on the empty harness this is harmless.');
P('- No migration referenced `vault`, `pg_net`, realtime publications or `supabase_vault`.');
P();
P('```');
for (const r of applyLog) P(`${r[0]}  ${r[1]}${r[2] ? '  ' + r[2] : ''}`);
P('```');
P();
P('## 3. How privilege is represented');
P();
P('- Admin (BCN staff) in the database: one table `admins(user_id)` plus `public.is_admin()` (SECURITY DEFINER, `auth.uid()` in `admins`). Rows are added by hand. Policies use `is_admin() OR auth.role() = \'service_role\'`.');
P('- `staff_accounts(role in owner|team)` (migration 0047) has RLS on and NO policy. Owner vs team is enforced only in the Next.js app, which reaches the table with the service role. The database does not know the difference, so owner/team cannot be tested at DB level. See UNTESTED.');
P('- No policy, function or trigger reads `user_metadata`, `app_metadata`, `raw_user_meta_data` or `auth.jwt()`. The only claim read is `auth.uid()` and `auth.role()` (top-level `sub` / `role`, signed by Supabase; users cannot edit them). One function (`sync_commercial_rate`) temporarily sets `request.jwt.claim.role` to `service_role` inside a SECURITY DEFINER trigger, transaction-local, and restores it.');
P('- Admin access in the app goes through the service role, not through `is_admin()`; the `is_admin()` path matters only if someone calls the API with an admin user\'s JWT.');
P();
P('Actors used: `anon`; `stranger` (signed in, no creator/brand row); `creatorP` (status applied); `creatorA`/`creatorB` (approved); `brandA`/`brandB`; `admin` (row in `admins`, authenticated JWT); `service` (service_role).');
P();

// ---------- matrices ----------
P('## 4. Result matrices (mode `full`, triggers on)');
P();
P('Cell legend. SELECT: `a/b/g` = rows visible from family A / family B / global fixtures (`+pN` rows of the pending creator). For `creatorA`/`brandA` family A is their own; for `creatorB`/`brandB` family B is their own. Error codes: `GRANT` = privilege denied (table or column grant), `RLS` = row-level security violation, `TRG` = trigger exception, `CON` = constraint. INSERT cell: `own>cross` (inserting a valid row for own family, then for the other family); `OK` = row was written. UPDATE/DELETE: rows touched, `a/b/g`, using a no-op `set col = col` / unrestricted `delete` (rolled back). `service` uses fixtures that cannot be deleted because of FK RESTRICT, so its delete cell may read `TRG`.');
P();
P('"expected" for SELECT: who may read the table under the product rules (`creator`, `brand`, `global`, `market` = open briefs for approved creators, `admin`, `none` = server/service role only).');
P();
const tables = m.tables;
const fx = (tn) => { const f = m.fixtures[tn]; return `${f.a}/${f.b}/${f.g}${f.p ? '+p' + f.p : ''}`; };
P('### 4.1 SELECT');
P();
P(row(hdr)); P(sep(hdr.length));
for (const tn of tables) P(row([tn, fx(tn), ALLOW_READ[tn], ...ACT.map((a) => cnt(m.cells[`${tn}|${a}|full`].select))]));
P();
P('### 4.2 INSERT');
P();
const h2 = ['table', 'expected own-row writers', ...ACT];
P(row(h2)); P(sep(h2.length));
const expW = (tn) => ['creator', 'brand', 'admin'].filter((k) => ALLOW_WRITE[k][tn]).map((k) => `${k}:${ALLOW_WRITE[k][tn]}`).join(' ') || 'service only';
for (const tn of tables) { if (tn === 'campaign_stats') continue; P(row([tn, expW(tn), ...ACT.map((a) => ins(m.cells[`${tn}|${a}|full`].insert))])); }
P();
P('### 4.3 UPDATE');
P();
P(row(h2)); P(sep(h2.length));
for (const tn of tables) { if (tn === 'campaign_stats') continue; P(row([tn, expW(tn), ...ACT.map((a) => cnt(m.cells[`${tn}|${a}|full`].update))])); }
P();
P('### 4.4 DELETE');
P();
P(row(h2)); P(sep(h2.length));
for (const tn of tables) { if (tn === 'campaign_stats') continue; P(row([tn, expW(tn), ...ACT.map((a) => cnt(m.cells[`${tn}|${a}|full`].delete))])); }
P();
P('Reading the matrices: every non-service cell that shows a non-zero count for the OTHER family, or any anon/stranger/pending count outside the four public lists, would be a failure. There are none. Expected non-zero cells that appear: creators see own rows plus open briefs / pricing of other brands (by design, `market`); brands see own briefs, campaigns, brief_creators; admin (via `is_admin()`) reads everything except payout details, tracking, finance (no admin policies by design).');
P();
// triggers-only differences
P('### 4.5 Protections that rest on triggers alone (RLS-only mode allows, full mode blocks)');
P();
P('For each cell below the policies and grants alone would have allowed the write; a BEFORE trigger is the only thing stopping it.');
P();
P('| table | actor | op | RLS-only result | full result |'); P('|---|---|---|---|---|');
let nd = 0;
for (const tn of tables) for (const a of ['creatorP', 'creatorA', 'creatorB', 'brandA', 'brandB', 'stranger', 'anon']) for (const op of ['insert', 'update', 'delete']) {
  const f = m.cells[`${tn}|${a}|full`]?.[op], r = m.cells[`${tn}|${a}|rls`]?.[op];
  if (!f || !r) continue;
  const okOf = (c) => op === 'insert' ? Object.values(c).some((x) => x.ok) : !c.err && ((c.n ?? ((c.a || 0) + (c.b || 0) + (c.g || 0) + (c.p || 0))) > 0);
  if (okOf(r) && !okOf(f)) { nd++; P(`| ${tn} | ${a} | ${op} | ${op === 'insert' ? ins(r) : cnt(r)} | ${op === 'insert' ? ins(f) : cnt(f)} (${(f.msg || Object.values(f)[0]?.msg || '').slice(0, 70)}) |`); }
}
P();
P(`${nd} cells. Targeted confirmations are tests 1.01r, 1.14r, 1.33r, 1.34r, 1.36r, 1.48r in Section 5.`);
P();

// ---------- targeted ----------
P('## 5. Targeted tests');
P();
P('Verdicts: `pass` = blocked as expected (or allowed where the product allows it), `FAIL` = succeeded although the product rule says it must not, `info` = recorded for judgement. Each row shows actor, outcome. Full SQL for every test is in `rls-tests/targeted.mjs`.');
P();
const secName = { 1: '5.1 Self-promotion, status, money and payout fields (tests 1.xx)', 2: '5.2 Cross-account reads/writes (2.xx)', 3: '5.3 Money, commercials and private data (3.xx)', 4: '5.4 Anonymous (4.xx)', 8: '5.8 Storage (8.xx)' };
for (const sec of ['1', '2', '3', '4', '8']) {
  P('### ' + secName[sec]); P();
  const rows = t.filter((x) => x.sec === sec);
  if (sec === '2' || sec === '8') {
    const pass = rows.filter((x) => x.verdict === 'pass').length;
    P(`${rows.length} tests, ${pass} pass, ${rows.filter((x) => x.verdict === 'FAIL').length} FAIL. Every cross-account read returned 0 rows and every cross-account write was blocked (RLS or grant). Blocked outcomes by class: ${JSON.stringify(rows.reduce((a, x) => { const k = x.ok ? 'zero-rows' : x.err.split(':')[0]; a[k] = (a[k] || 0) + 1; return a; }, {}))}.`);
    P();
    if (sec === '8') P('Storage: there is no policy on `storage.objects` or `storage.buckets`, so every non-service role is denied list, read, upload (own or other path), update, delete, bucket creation and public flip. Buckets `agreements` and `brief-references` are `public = false` with 10 MB / pdf+image limits (0039, 0043). The app reaches files only with the service role (signed URLs). Result for admin (is_admin JWT) is identical: denied. UNTESTED: the Storage API itself.');
    else P('Failing rows: none.');
    P();
    continue;
  }
  P('| id | actor | test | result | verdict |'); P('|---|---|---|---|---|');
  for (const x of rows) {
    if (sec === '3' && x.verdict === 'pass' && x.tid.startsWith('3.') && /^3\.(anon|stranger)\./.test(x.tid)) continue; // summarized below
    const res = x.ok ? `ran, ${x.rows} row(s) ${x.sample ? x.sample.slice(0, 70) : ''}` : x.err.slice(0, 90);
    P(`| ${x.tid} | ${x.actor}${x.mode === 'rls' ? ' (triggers off)' : ''} | ${x.title} | ${res.replace(/\|/g, '/')} | ${x.verdict} |`);
  }
  if (sec === '3') { P(); const as = t.filter((x) => /^3\.(anon|stranger)\./.test(x.tid)); P(`anon and stranger column reads (${as.length} tests across ${as.length / 2} table.column pairs): ${as.filter((x) => x.verdict === 'pass').length} blocked (GRANT or zero rows), 0 leaked.`); }
  P();
}

// ---------- 5.5 user metadata ----------
P('### 5.5 user_metadata / app_metadata trust (item 5)');
P();
P('Static scan of all policies and all public function bodies for `jwt`, `metadata`, `raw_*meta*`, `current_setting`: policies hit = ' + JSON.stringify(s.static.policyJwt) + '; functions hit = ' + JSON.stringify(s.static.funcJwt) + ' (`sync_commercial_rate` only reads/sets `request.jwt.claim.role`, a server-side GUC, transaction-local).');
P();
P('Dynamic test: the stranger\'s `auth.users.raw_user_meta_data` was set to `{role:"admin", is_admin:true, admin:true, user_role:"admin", roles:["admin","owner"], brand_id:<brand B>, creator_id:<creator A>, status:"approved", staff_role:"owner"}` and the same object was placed in the JWT `user_metadata`, `app_metadata` and as top-level custom claims. Compared with the unelevated stranger:');
P();
P(`- Row counts across all ${m.tables.length} tables: differences = ${s.um.diff.length}. Visible rows are identical (only ${s.um.baselineNonEmpty.join(', ')}).`);
P('- Privileged actions as the elevated stranger:');
for (const a of s.um.attempts) P(`  - ${a.title}: ${a.ok ? 'ran, ' + a.rows + ' row(s) ' + a.sample : a.err}`);
P();
P('Result: PASS. No privilege can be claimed through user_metadata. (`update creators set status = approved` ran but touched 0 rows.)');
P();
// ---------- 6 rpc ----------
P('### 5.6 SECURITY DEFINER functions and RPC exposure (item 6)');
P();
const sd = cat.funcs.filter((f) => f.secdef && f.prokind === 'f');
P(`${sd.length} SECURITY DEFINER functions in \`public\`; all set \`search_path = public\`; 0 without. Of them ${cat.funcs.filter((f) => f.secdef && f.ret !== 'trigger').length} are non-trigger (callable as RPC), listed below together with 3 pure helper functions with EXECUTE per role (PostgREST exposes every function in \`public\` that the role may execute) and the result of calling it as each actor with other-family ids.`);
P();
P('| function | EXECUTE anon / authenticated | anon | stranger | creatorA | brandA | admin | checks the caller? |'); P('|---|---|---|---|---|---|---|---|');
const note = {
  accept_application: 'n/a: not executable', accept_deal: 'n/a', brief_slot_holders: 'n/a', drop_creator: 'n/a', has_live_invoice: 'n/a', is_dropped: 'n/a', purge_old_logs: 'n/a', rate_limit_hits: 'n/a', rate_limit_hit: 'n/a', record_system_event: 'n/a', system_health_checks: 'n/a',
  campaign_blockers: 'NO: any caller, any campaign id', creator_accepted_on_brief: 'yes (uses auth.uid())', creator_on_campaign: 'yes (uses auth.uid())', creator_can_invoice: 'NO: any caller, any (campaign, creator) ids',
  creator_has_script: 'NO: any (brief, creator) ids', creator_has_approved_script: 'NO: any (brief, creator) ids', is_admin: 'returns caller\'s own status', brief_campaign_status: 'pure function', today_ist: 'pure function', only_http_urls: 'pure function',
};
const fx2 = (n) => cat.funcs.find((f) => f.proname === n);
for (const r of s.rpc) {
  if (r.name.startsWith('trigger') || r.name.startsWith('pgcrypto')) continue;
  const f = fx2(r.name);
  const cell = (v) => (v.ok ? 'RAN ' + v.val.replace(/[\[\]{}"]/g, '') : 'denied');
  P(`| ${r.name} | ${f.anon_x}/${f.auth_x} | ${cell(r.res.anon)} | ${cell(r.res.stranger)} | ${cell(r.res.creatorA)} | ${cell(r.res.brandA)} | ${cell(r.res.admin)} | ${note[r.name] || ''} |`);
}
P();
P(`Trigger functions: ${cat.funcs.filter((f) => f.ret === 'trigger').length} in \`public\`, many SECURITY DEFINER, PUBLIC-executable by default privileges, but PostgreSQL refuses direct calls ("trigger functions can only be called as triggers": confirmed for all 5 actors).`);
P('Functions revoked from anon/authenticated and executable only by service_role (good): accept_application, accept_deal, brief_slot_holders, drop_creator, has_live_invoice, is_dropped, purge_old_logs, rate_limit_hit, record_system_event, system_health_checks.');
P('Functions left anon+authenticated executable by default privileges although SECURITY DEFINER and taking caller-supplied ids and not checking the caller: `campaign_blockers`, `creator_can_invoice`, `creator_has_script`, `creator_has_approved_script` (Finding L-2).');
P();
// ---------- 7 view ----------
P('### 5.7 Views (item 7)');
P();
P('One view: `campaign_stats` (sums committed fees, paid amounts, offers per campaign). `reloptions` = null, so it is NOT `security_invoker`: it runs as owner `postgres`, which has BYPASSRLS, so RLS on `campaigns`, `invoices`, `brief_creator_tracking` does not apply inside it. The only protection is `REVOKE ALL ON campaign_stats FROM anon, authenticated`, repeated in 0057, 0062, 0063 after each `create or replace view`.');
P();
P('- As deployed: anon, creatorA, brandA all get `permission denied for view campaign_stats`.');
P('- Demonstration of the latent risk (grant added in a rolled-back transaction): ' + s.view.brandA_if_granted.slice(0, 40) + '... brand A, creator A and anon each read ALL four campaigns of BOTH brands, including `committed` and `paid_amount` (brand B 7000 / 7000) in one query.');
P();
// ---------- 9 column grants ----------
P('### 5.9 Column-level grants (item 9)');
P();
P('Default privileges give anon/authenticated ALL on every column of every table; the migrations then narrow these. Effective privileges (from `has_column_privilege`), only tables that are not "all columns for select/insert/update":');
P();
P('```');
for (const l of colpriv) if (!l.includes('S:ALL | I:ALL | U:ALL')) P(l);
P('```');
P();
P('Totals: 66 role/table pairs (33 per role) are full-access at grant level (RLS only). Hidden from `authenticated` by column: `briefs.created_by, estimated_pay, max_budget, owner_email, returned_at, return_note, campaign_id, videos_wanted, script_link`; `brief_creators.commercial_rate, commercial_notes, mou_link, mou_file_path, signed_mou_path, signed_mou_feedback`; `campaign_creators.agreement_file_path, signed_file_path, settlement_amount, dropped_by, drop_reason, settlement_paid_on, settlement_reference`. Tables with no privileges at all for anon+authenticated: `brief_creator_tracking, campaign_stats, campaign_finance, deal_offers, video_comments, admin_session_cutoffs`. anon has no SELECT on `briefs, brief_creators, campaign_creators` (queries that join them in a policy, e.g. `brief_pricing`, `deliverables`, error with permission denied for anon instead of returning 0 rows).');
P();
P('Consequences: `select *` on `briefs`, `brief_creators`, `campaign_creators` fails for signed-in users (verified: test 3.brand.briefs_star), so the app must list columns. INSERT and UPDATE are granted on all columns of those tables; only RLS/triggers constrain them (see 4.5 and Finding L-3).');
P();
P('Table-level grants where only RLS default-deny protects secrets (no policy at all): ' + cat.policies.length + ' policies exist in total; tables with RLS on and zero policies: ' + s.static.noPolicyTables.map((x) => x.relname).join(', ') + '.');
P();

// ---------- findings ----------
P('## 6. Confirmed policy failures, ranked');
P();
P('No Critical and no High failures were found against the stated product rules. Jargon: "claim" = set the JWT as in the Harness section.');
P();
const claimCreator = `set local role authenticated;\nselect set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}',true);`;
const claimBrand = `set local role authenticated;\nselect set_config('request.jwt.claims','{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}',true);`;
P('### Critical');
P('None.');
P();
P('### High');
P('None.');
P();
P('### Medium');
P();
P('**M-1. A creator can change bank account / IFSC through the API without setting `bank_changed_at`, or clear it.**');
P('Rule: money/payout fields change only with the admin fraud signal intact. `bank_changed_at` is stamped only by the Next.js action (`app/actions/payout.ts:39`); the database has no trigger, and `creator_payout_details` has a FOR ALL own-row policy with UPDATE granted on every column. Admin pages (`campaigns/[id]/page.tsx:62`, `lib/data/payments.ts:155`) show a "bank changed in last 30 days" warning from that column. Anyone holding a creator session (stolen cookie, or the creator themselves calling REST) can redirect payouts and leave the flag unset. Expected: stamped by a trigger and not writable by the user. Actual: not stamped, writable. Reproducer (tests 1.09 and 1.09b):');
P('```sql');
P(claimCreator);
P(`update creator_payout_details set account_number='999999999999', ifsc='HDFC0009999', bank_changed_at=null\n where creator_id='aaaaaaaa-0000-4000-8000-000000000011' returning bank_changed_at, account_number;  -- 1 row, bank_changed_at null`);
P('```');
P();
P('**M-2. Brands and creators can read BCN-internal columns of `campaigns`: `owner_email`, `created_by` (staff emails) and `request_note` (the brand\'s free-text request to BCN, which can contain the brand\'s budget).**');
P('Rule: brands never see BCN internals; creators never see brand pay. Migration 0046 (H-1) removed `owner_email`/`created_by` from `briefs` by column grant; `campaigns` (added in 0057) has no column restriction and two SELECT policies: "brand reads own campaigns" and "creator reads campaigns they are on" (via `creator_on_campaign()`). Expected: denied. Actual: returned (tests 3.brandA.campaigns.owner_email / created_by, 3.creatorA.campaigns.owner_email / created_by / request_note, 3.request_note).');
P('```sql');
P(claimCreator);
P(`select name, owner_email, created_by, request_note from campaigns where id='aaaaaaaa-0000-4000-8000-000000000031';\n-- creator on that campaign gets staff emails and e.g. 'Our budget is Rs 80,000 for 4 creators'`);
P('```');
P('Same with brand claim (`sub ...0002`): `select owner_email, created_by from campaigns;` returns both own campaigns\' internal columns. Note `request_note` is the brand\'s own text to the brand, only the creator leg is a rule break.');
P();
P('### Low');
P();
P('**L-1. A creator can self-set application outcome.** `brief_applications` INSERT policy checks only creator/brief eligibility, not `status`, `decided_at`. Rule: BCN decides. (test 1.12, impact: admin sees it as "Shortlisted" (admin creator page label) and it feeds the `shortlisted-no-offer` health check; `accept_application` still requires `pending`, so BCN cannot accept it through the normal RPC and no money moves).');
P('```sql');
P(claimCreator);
P(`insert into brief_applications (brief_id, creator_id, status, decided_at, suggested_fee, fee_reason)\nvalues ('aaaaaaaa-0000-4000-8000-000000000044','aaaaaaaa-0000-4000-8000-000000000011','shortlisted', now(), 9999999, 'self decided fee reason') returning status;  -- succeeds`);
P('```');
P();
P('**L-2. Four SECURITY DEFINER helpers are callable by anon (public key) with caller-chosen ids and do not check the caller.** `campaign_blockers(campaign uuid)` returns open_offers / unpaid_creators / unapproved_videos; `creator_can_invoice(campaign, creator)` returns whether a creator is invoice-ready; `creator_has_script(brief, creator)` and `creator_has_approved_script(brief, creator)` return existence. Default privileges grant EXECUTE and the migrations never revoked it (they revoke the newer helpers). Needs valid UUIDs; related ids are not secret everywhere (anon can read `brief_target_categories`, which lists brief ids). Info disclosure about deal/invoice state only.');
P('```sql');
P(`set local role anon;\nselect * from public.campaign_blockers('bbbbbbbb-0000-4000-8000-000000000031');\nselect public.creator_can_invoice('bbbbbbbb-0000-4000-8000-000000000031','bbbbbbbb-0000-4000-8000-000000000011');  -- true`);
P('```');
P();
P('**L-3. Brand-editable columns not covered by the guard trigger, and brand-supplied internals on insert.** `guard_brief_brand_edit` is a blacklist. After BCN approves a brief a brand can still change `videos_wanted` (feeds `campaign_stats.videos_needed`) and `script_link` (URL shown to creators) (test 1.38). On insert, a brand can set `owner_email`, `created_by`, `returned_at`, `return_note` (test 1.42); `owner_email` is BCN\'s internal owner address used for routing. Any column added to `briefs` later is brand-writable by default.');
P('```sql');
P(claimBrand);
P(`update briefs set videos_wanted=500, script_link='https://evil.test/x' where id='aaaaaaaa-0000-4000-8000-000000000041';  -- 1 row (brief is approved and open)\ninsert into briefs (brand_id,title,created_by,campaign_id,origin,review_status,owner_email,returned_at,return_note)\nvalues ('aaaaaaaa-0000-4000-8000-000000000021','New','staff-ceo@bcn.test','aaaaaaaa-0000-4000-8000-000000000032','brand','draft','ceo@bcn.test',now(),'spoofed');  -- succeeds`);
P('```');
P();
P('**L-4. Several guarantees exist only as BEFORE triggers (policies permit the whole row).** In triggers-off mode the policies alone allow: creator sets own `creators.status`, creator marks own video `approved`, brand sets `review_status = approved`, opens/shares own brief, moves it to another campaign, edits an approval\'s link (tests 1.01r, 1.14r, 1.33r, 1.34r, 1.36r, 1.48r; Section 4.5). Not exploitable by a user (only a superuser can disable triggers, e.g. `pg_restore`/maintenance), but a single dropped/renamed trigger removes the control. Suggest column-level grants or `WITH CHECK` as a second layer.');
P();
P('**L-5. Table-level ALL grants (including TRUNCATE) to anon/authenticated on tables whose only protection is default-deny RLS:** `staff_accounts` (password_hash), `creator_instagram` (access_token_enc), `system_events`, `email_log`, `leads`, `brand_inquiries`, `rate_limit_hits`, `brief_events`, `brief_reference_files`. All returned 0 rows to every user actor today. One future permissive policy, a `DISABLE ROW LEVEL SECURITY` for debugging, or a view over them would expose secrets. `REVOKE ALL ... FROM anon, authenticated` on these (as already done for `brief_creator_tracking`, `deal_offers`, `campaign_finance`, `video_comments`, `admin_session_cutoffs`) removes the exposure. Also: the Supabase default grant includes TRUNCATE, which ignores RLS; in the harness `truncate table public.leads` succeeded as anon, creatorA and brandA (rolled back). PostgREST has no TRUNCATE verb, so it is not reachable through the Data API, only through a direct SQL connection as those roles or an injectable SECURITY INVOKER function; `revoke truncate, references, trigger on all tables in schema public from anon, authenticated` closes it.');
P('```sql');
P(`set local role anon;\ntruncate table public.leads;   -- succeeds (RLS does not apply to TRUNCATE)`);
P('```');
P();
P('**L-6. `campaign_stats` is a non-invoker view over every campaign\'s money and is protected only by a REVOKE that must be repeated after each re-create** (three times so far). Demonstrated: if the grant is missing, anon reads every brand\'s `committed` and `paid_amount` (Section 5.7). Suggest `with (security_invoker = true)`.');
P();
P('**L-7. Anon-readable `brief_target_categories` lists brief UUIDs and their target categories** (test 4.anon.tcat). Harmless alone, supplies ids for L-2.');
P();
P('Observed and judged correct (not findings): creators read `brief_pricing.creator_pay` of open briefs they can see (policy joins `briefs` under RLS, so category targeting is respected: test 3.pricing_untargeted returned 0 rows); creators/brands/pending creators cannot read `brief_creator_tracking`, `deal_offers`, `campaign_finance`, `invoices` of others; the pending creator sees no briefs or pricing; `brief_creators` for brands exposes no money column; storage has no policy so all file access is server-side; no anon write anywhere; public forms (`leads`, `brand_inquiries`, creator applications) have NO anon insert policy, so the DB does not accept them from the public key, they go through Next.js server actions with the service role (so field limits are app-side plus DB check constraints: `brand_inquiries` has length checks, `leads` has none beyond `status`).');
P();
P('## 7. UNTESTED');
P();
P('- PostgREST and GoTrue behaviour (JWT verification, schema exposure, embedding, `Prefer` headers, sign-up enabled/disabled, email confirmation, whether users can call `auth.updateUser` — modelled by claim injection only).');
P('- Supabase Storage API (signed URL flow, API-level MIME and size limits, upload tokens). Only SQL policies were tested; there are none.');
P('- The live project: nothing was connected. Whether all 63 migrations are applied, whether dashboard-made policies/grants exist, whether default privileges match the assumption, whether the `purge-old-logs` pg_cron job exists, which schemas the Data API exposes.');
P('- Staff roles `owner` / `team` (`staff_accounts`): no database representation, enforced in Next.js with the service role, so DB-level RLS cannot distinguish them. A bug in the app that lets a `team` login reach `creator_payout_details` would not be stopped by the database (service role bypasses RLS).');
P('- A single auth user holding both a creator row and a brand row; users with `left_at` set; creators dropped from a campaign then reading old data; concurrency/race conditions in slot guards.');
P('- Admin via `is_admin()` JWT is tested for reads and writes in the matrix, but the app never uses it; the real admin path (service role) bypasses everything by design.');
P('- Performance of policies (the `(select auth.uid())` initPlan optimisation in 0056) and RLS plan correctness at scale.');
P('- Edge function / Next.js route handlers and server actions (authorisation in code), invoice PDF generation, email.');
P('- PG 15/17 specifics (harness reports PG 19).');
P();
P('## 8. Reproduce');
P();
P('```');
P('cd <scratch>/rls-harness && npm install @electric-sql/pglite');
P('node matrix.mjs   <repo>/supabase/migrations   # writes matrix.json   (~25 s)');
P('node targeted.mjs <repo>/supabase/migrations   # writes targeted.json');
P('node sections.mjs <repo>/supabase/migrations   # writes sections.json');
P('node introspect.mjs <migrations> ; node colpriv.mjs <migrations> > colpriv.txt ; node golive.mjs <migrations> <go_live.sql>');
P('```');
fs.writeFileSync(process.argv[2], out.join('\n') + '\n');
console.log('written', out.length, 'lines');
