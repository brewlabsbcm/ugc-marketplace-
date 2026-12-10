// Database rule tests for migrations 0064 to 0066, run in PGlite (in-memory
// Postgres). Nothing here connects to any real project.
// Usage: node rules.mjs <path to supabase/migrations>
import { build } from './apply.mjs';
import { fixturesSQL, F, ACTORS } from './lib.mjs';

const migDir = process.argv[2];
const { db, results } = await build(migDir, () => {});
const failed = results.filter((r) => r[1] !== 'OK');
if (failed.length) { console.log('MIGRATIONS FAILED', failed); process.exit(1); }

const as = async (actor, fn) => {
  await db.exec(`set role ${ACTORS[actor]?.role ?? 'service_role'}`);
  await db.exec(`select set_config('request.jwt.claims','${JSON.stringify((ACTORS[actor] ?? ACTORS.service).claims)}', false)`);
  try { return await fn(); } finally { await db.exec(`reset role`); await db.exec(`select set_config('request.jwt.claims','', false)`); }
};
const svc = async (fn) => { await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}', false)`); try { return await fn(); } finally { await db.exec(`select set_config('request.jwt.claims','', false)`); } };

await svc(() => db.exec(fixturesSQL().replaceAll("'owner@bcn.test','Owner One','owner'", "'owner@bcn.test','Owner One','super_admin'").replaceAll("'team@bcn.test','Team One','team'", "'team@bcn.test','Team One','executor'")));

let pass = 0, fail = 0;
const check = async (name, fn, expect) => {
  let err = null, val;
  try { val = await fn(); } catch (e) { err = e.message; }
  const ok = expect === 'error' ? !!err : expect === 'ok' ? !err : (!err && expect(val));
  if (ok) pass++; else { fail++; console.log('FAIL', name, err ?? JSON.stringify(val)); }
};
const q = (sql) => db.query(sql);
const A = F('A');

// ---- 0064 roles
await check('roles are the three new ones', () => svc(() => q(`insert into staff_accounts (email,name,role) values ('x@bcn.test','Xx','owner')`)), 'error');
await check('mapped rows exist', () => svc(() => q(`select role from staff_accounts where email in ('owner@bcn.test','team@bcn.test') order by email`)), (r) => r.rows.map((x) => x.role).join() === 'super_admin,executor');
await check('seeded super admins', () => svc(() => q(`select count(*)::int c from staff_accounts where email in ('dhruv@blackcoffee.media','nupur@blackcoffee.media') and role='super_admin'`)), (r) => r.rows[0].c === 2);
await check('cannot demote the last super admin', async () => {
  await svc(() => q(`update staff_accounts set active=false where role='super_admin' and email not in ('owner@bcn.test')`));
}, 'ok'); // others deactivated while owner@ remains
await check('last active super admin protected', () => svc(() => q(`update staff_accounts set role='executor' where email='owner@bcn.test'`)), 'error');
await svc(() => q(`update staff_accounts set active=true where email='dhruv@blackcoffee.media'`));
await check('demotion fine when another remains', () => svc(() => q(`update staff_accounts set role='finance_hr' where email='owner@bcn.test'`)), 'ok');
await svc(() => q(`insert into staff_accounts (email,name,role) values ('ops-a@bcn.test','Ops A','executor'),('b@bcn.test','Bee','executor'),('fin@bcn.test','Fin','finance_hr') on conflict do nothing`));

// ---- 0066 hidden maximum and money visibility
await svc(() => q(`insert into brief_limits (brief_id, max_per_creator) values ('${A.b1}', 7000)`));
await svc(() => q(`insert into brief_money (brief_id, videos, content_fee_per_video, ad_rights_months, ad_rights_fee, posting_fee) values ('${A.b1}', 1, 4000, 3, 1000, 500)`));
await svc(() => q(`insert into brief_plan (brief_id, final_delivery_on, approve_creators, approve_scripts) values ('${A.b1}', '2027-02-01', true, false)`));
await check('creator cannot read the maximum', () => as('creatorA', () => q(`select * from brief_limits`)), 'error');
await check('brand cannot read the maximum', () => as('brandA', () => q(`select * from brief_limits`)), 'error');
await check('anon cannot read the maximum', () => as('anon', () => q(`select * from brief_limits`)), 'error');
await check('creator reads money lines on an open brief', () => as('creatorA', () => q(`select * from brief_money`)), (r) => r.rows.length === 1);
await check('brand reads no money lines', () => as('brandA', () => q(`select * from brief_money`)), (r) => r.rows.length === 0);
await check('brand reads own plan', () => as('brandA', () => q(`select * from brief_plan`)), (r) => r.rows.length === 1);
await check('other brand does not', () => as('brandB', () => q(`select * from brief_plan`)), (r) => r.rows.length === 0);
await check('brand cannot write plan', () => as('brandA', () => q(`update brief_plan set approve_scripts = true`)), 'error');
await check('ad rights amount without a period refused', () => svc(() => q(`insert into brief_money (brief_id, videos, content_fee_per_video, ad_rights_fee) values ('${A.b3}', 1, 1000, 500)`)), 'error');
await check('ad rights period of 2 months refused', () => svc(() => q(`insert into brief_money (brief_id, videos, content_fee_per_video, ad_rights_months, ad_rights_fee) values ('${A.b3}', 1, 1000, 2, 500)`)), 'error');

// ---- 0066 ownership transfer
const camp = A.camp; // owner ops-A@bcn.test
let tid;
await check('only the owner can ask', () => svc(() => q(`select request_campaign_transfer('${camp}', 'b@bcn.test', 'fin@bcn.test', null)`)), 'error');
await check('cannot hand to Finance + HR', () => svc(() => q(`select request_campaign_transfer('${camp}', 'ops-a@bcn.test', 'fin@bcn.test', null)`)), 'error');
await check('owner asks, case-insensitively', async () => { const r = await svc(() => q(`select request_campaign_transfer('${camp}', 'Ops-A@bcn.test', 'b@bcn.test', 'going away') as id`)); tid = r.rows[0].id; }, 'ok');
await check('owner unchanged while pending', () => svc(() => q(`select owner_email from campaigns where id='${camp}'`)), (r) => r.rows[0].owner_email === 'ops-A@bcn.test');
await check('a second pending one is refused', () => svc(() => q(`select request_campaign_transfer('${camp}', 'ops-a@bcn.test', 'owner@bcn.test', null)`)), 'error');
await check('the sender cannot accept', () => svc(() => q(`select answer_campaign_transfer('${tid}', 'ops-a@bcn.test', 'accept')`)), 'error');
await check('a stranger cannot accept', () => svc(() => q(`select answer_campaign_transfer('${tid}', 'fin@bcn.test', 'accept')`)), 'error');
await check('receiver accepts, owner changes', async () => { await svc(() => q(`select answer_campaign_transfer('${tid}', 'b@bcn.test', 'accept')`)); }, 'ok');
await check('owner is now b', () => svc(() => q(`select owner_email from campaigns where id='${camp}'`)), (r) => r.rows[0].owner_email === 'b@bcn.test');
await check('answered twice refused', () => svc(() => q(`select answer_campaign_transfer('${tid}', 'b@bcn.test', 'accept')`)), 'error');
await check('functions are not callable by a signed-in user', () => as('creatorA', () => q(`select request_campaign_transfer('${camp}', 'b@bcn.test', 'ops-a@bcn.test', null)`)), 'error');
let t2;
await svc(async () => { const r = await q(`select request_campaign_transfer('${camp}', 'b@bcn.test', 'ops-a@bcn.test', null) as id`); t2 = r.rows[0].id; });
await check('decline leaves the owner', async () => { await svc(() => q(`select answer_campaign_transfer('${t2}', 'ops-a@bcn.test', 'decline')`)); }, 'ok');
await check('owner still b', () => svc(() => q(`select owner_email from campaigns where id='${camp}'`)), (r) => r.rows[0].owner_email === 'b@bcn.test');

// ---- 0066 asking once
await svc(() => q(`delete from brief_applications where brief_id='${A.b4}'`));
const ins = (cols, vals) => as('creatorA', () => q(`insert into brief_applications (brief_id, creator_id, ${cols}) values ('${A.b4}','${A.creator}', ${vals})`));
await check('cannot apply already shortlisted', () => ins('status', `'shortlisted'`), 'error');
await check('cannot apply with a decision date', () => ins('decided_at', `now()`), 'error');
await check('cannot set a final offer', () => ins('final_offer_total', `100`), 'error');
await check('ask without a reason refused', () => ins('suggested_fee, asked_count', `9000, 1`), 'error');
await check('ask without marking it as an ask refused', () => ins('suggested_fee, fee_reason', `9000, 'two extra shoot days'`), 'error');
await check('plain application is fine', () => ins('message', `'hello'`), 'ok');
await svc(() => q(`delete from brief_applications where brief_id='${A.b4}'`));
await svc(() => q(`insert into brief_limits (brief_id, max_per_creator) values ('${A.b4}', 7000) on conflict (brief_id) do update set max_per_creator = 7000`));
await check('ask above the maximum is flagged', async () => { await ins('suggested_fee, asked_count, fee_reason', `9000, 1, 'two extra shoot days'`); }, 'ok');
await check('flag stored', () => svc(() => q(`select above_maximum from brief_applications where brief_id='${A.b4}'`)), (r) => r.rows[0].above_maximum === true);
const untouched = (r) => r.affectedRows === 0; // no update policy for creators: the row is simply not theirs to change
await check('creator cannot change the flag or the decision later', () => as('creatorA', () => q(`update brief_applications set above_maximum=false, status='shortlisted' where brief_id='${A.b4}'`)), untouched);
await check('creator cannot ask again', () => as('creatorA', () => q(`update brief_applications set suggested_fee=8000 where brief_id='${A.b4}'`)), untouched);
await check('the flag is still set', () => svc(() => q(`select above_maximum, status from brief_applications where brief_id='${A.b4}'`)), (r) => r.rows[0].above_maximum === true && r.rows[0].status === 'pending');

// ---- 0066 revision limit
await db.exec(`set session_replication_role = replica`); await db.exec(`delete from payments; delete from invoices;`); await db.exec(`set session_replication_role = origin`);
const setRev = (rev, extra) => svc(() => q(`update deliverables set status='pending_admin', revision=${rev}, extra_round_allowed=${extra} where id='${A.video}'`));
const reject = () => svc(() => q(`update deliverables set status='rejected', rejected_by='admin', feedback='fix it' where id='${A.video}'`));
for (const [rev, extra, ok] of [[1, false, true], [2, false, true], [3, false, false], [3, true, true], [4, true, false]]) {
  await setRev(rev, extra);
  await check(`changes on revision ${rev}, extra=${extra} -> ${ok ? 'allowed' : 'refused'}`, reject, ok ? 'ok' : 'error');
}

// ---- 0067 bank change stamp, helper grants, health keys
await svc(() => q(`insert into creator_payout_details (creator_id, upi_id, pan_number) values ('${A.creator}', 'aa@okbank', 'ABCDE1234F') on conflict (creator_id) do nothing`));
await check('first save leaves bank_changed_at empty', () => svc(() => q(`select bank_changed_at from creator_payout_details where creator_id='${A.creator}'`)), (r) => r.rows[0].bank_changed_at === null);
await check('changing the UPI id works', async () => { await svc(() => q(`update creator_payout_details set upi_id='bb@okbank' where creator_id='${A.creator}'`)); }, 'ok');
await check('and stamps the change', () => svc(() => q(`select bank_changed_at from creator_payout_details where creator_id='${A.creator}'`)), (r) => r.rows[0].bank_changed_at !== null);
await svc(() => q(`update creator_payout_details set bank_changed_at=null where creator_id='${A.creator}'`));
await svc(() => q(`update creator_payout_details set pan_number='ABCDE1234G' where creator_id='${A.creator}'`));
await check('changing something else does not stamp', () => svc(() => q(`select bank_changed_at from creator_payout_details where creator_id='${A.creator}'`)), (r) => r.rows[0].bank_changed_at === null);
await check('anon cannot call creator_can_invoice', () => db.query(`select has_function_privilege('anon', 'public.creator_can_invoice(uuid, uuid)', 'execute') as x`), (r) => r.rows[0].x === false);
await check('anon cannot call campaign_blockers', () => db.query(`select has_function_privilege('anon', 'public.campaign_blockers(uuid)', 'execute') as x`), (r) => r.rows[0].x === false);
await check('health check reports every migration', () => db.query(`select public.system_health_checks() as h`), (r) => { const h = r.rows[0].h; return h.m0053 && h.m0057 && h.m0064 && h.m0066 && h.m0067; });

// ---- 0068 video unlock rules
const vb = (await svc(() => q(`select brief_id, creator_id from deliverables where id='${A.video}'`))).rows[0];
const vcamp = (await svc(() => q(`select campaign_id from briefs where id='${vb.brief_id}'`))).rows[0].campaign_id;
await db.exec(`set session_replication_role = replica`); await db.exec(`delete from deliverables where id='${A.video}'`); await db.exec(`set session_replication_role = origin`);
await svc(() => q(`insert into campaign_creators (campaign_id, creator_id) values ('${vcamp}', '${vb.creator_id}') on conflict (campaign_id, creator_id) do update set signed_at = null, dropped_at = null`));
await svc(() => q(`insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${vb.brief_id}', '${vb.creator_id}', 'script', 'https://x.test/s', 'pending_admin', 1) on conflict do nothing`));
const sendVideo = () => as('creatorA', () => q(`insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${vb.brief_id}', '${vb.creator_id}', 'video', 'https://x.test/v', 'pending_admin', 1)`));
await svc(() => q(`update brief_creators set mou_received_at = null, finalized_at = null where brief_id='${vb.brief_id}' and creator_id='${vb.creator_id}'`));
await check('video refused before the agreement is signed', sendVideo, 'error');
await check('BCN can still record a video before signing', () => svc(() => q(`insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${vb.brief_id}', '${vb.creator_id}', 'video', 'https://x.test/v2', 'pending_admin', 1)`)), 'ok');
await svc(() => q(`delete from deliverables where brief_id='${vb.brief_id}' and type='video'`));
await svc(() => q(`update brief_creators set decision = 'accepted', signed_mou_uploaded_at = now() where brief_id='${vb.brief_id}' and creator_id='${vb.creator_id}'`));
await check('an uploaded copy BCN has not checked does not count as signed', () => svc(() => q(`select signed_at from campaign_creators where campaign_id='${vcamp}' and creator_id='${vb.creator_id}'`)), (r) => r.rows[0].signed_at === null);
await check('video still refused with an unchecked copy', sendVideo, 'error');
await svc(() => q(`update brief_creators set mou_received_at = now() where brief_id='${vb.brief_id}' and creator_id='${vb.creator_id}'`));
await check('checking it marks the campaign agreement signed', () => svc(() => q(`select signed_at from campaign_creators where campaign_id='${vcamp}' and creator_id='${vb.creator_id}'`)), (r) => r.rows[0].signed_at !== null);
await svc(() => q(`update briefs set product_needed = true where id='${vb.brief_id}'`));
await check('video refused while the product has not arrived', sendVideo, 'error');
await svc(() => q(`update brief_creators set shipping_status = 'delivered' where brief_id='${vb.brief_id}' and creator_id='${vb.creator_id}'`));
await check('video accepted once everything is done', async () => { await sendVideo(); }, 'ok');
await svc(() => q(`delete from deliverables where brief_id='${vb.brief_id}' and type='video'`));
await svc(() => q(`update campaign_creators set dropped_at = now() where campaign_id='${vcamp}' and creator_id='${vb.creator_id}'`));
await check('a dropped creator cannot send a video', sendVideo, 'error');
await svc(() => q(`delete from deliverables where brief_id='${vb.brief_id}' and type='video'`));

// ---- 0069: money lines, script and creator approval, pause, cancel, extensions
const B = F('B');
const sendAs = (actor, sql) => as(actor, () => q(sql));
const one = async (sql) => (await svc(() => q(sql))).rows[0];
await db.exec(`set session_replication_role = replica`);
await db.exec(`delete from payments; delete from invoices; delete from deliverables where brief_id='${B.b1}'; delete from brief_applications where brief_id='${B.b3}';
  delete from brief_approvals where brief_id in ('${B.b1}','${B.b3}','${B.b4}'); delete from brief_creator_tracking where brief_id in ('${B.b3}','${B.b4}')`);
await db.exec(`set session_replication_role = origin`);

// Money lines travel with the deal and the invoice total.
await svc(() => q(`update brief_creator_tracking set ad_rights_months=3, ad_rights_fee=1000, posting_fee=500 where brief_id='${B.b1}' and creator_id='${B.creator}'`));
await check('deal total counts all three lines', () => one(`select public.deal_total(t)::int v from brief_creator_tracking t where brief_id='${B.b1}' and creator_id='${B.creator}'`), (r) => r.v === 7000 + 1000 + 500);
await check('and the older figure follows', () => one(`select commercial_rate v from brief_creators where brief_id='${B.b1}' and creator_id='${B.creator}'`), (r) => r.v === '8500');

// Script approval.
await svc(() => q(`insert into brief_plan (brief_id, final_delivery_on, approve_scripts) values ('${B.b1}', current_date + 40, true) on conflict (brief_id) do update set approve_scripts = true`));
await check('with the switch on a script cannot go straight to the creator', () => svc(() => q(`insert into deliverables (brief_id, creator_id, type, content, status) values ('${B.b1}','${B.creator}','script','https://x.test/s1','approved')`)), 'error');
const script = (await svc(() => q(`insert into deliverables (brief_id, creator_id, type, content, status) values ('${B.b1}','${B.creator}','script','https://x.test/s1','pending_brand') returning id`))).rows[0].id;
await check('creator cannot see a script waiting for the brand', () => sendAs('creatorB', `select * from deliverables where id='${script}'`), (r) => r.rows.length === 0);
await check('the brand can see it', () => sendAs('brandB', `select * from deliverables where id='${script}'`), (r) => r.rows.length === 1);
await check('BCN cannot approve it for the brand', () => svc(() => q(`update deliverables set status='approved' where id='${script}'`)), 'error');
await check('creator cannot shoot against it yet', () => sendAs('creatorB', `insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${B.b1}','${B.creator}','video','https://x.test/v','pending_admin',1)`), 'error');
await check('another brand cannot answer it', () => svc(() => q(`select brand_answer_script('${script}','${A.brand}', true, null)`)), 'error');
await check('a signed-in brand cannot call the function itself', () => sendAs('brandB', `select brand_answer_script('${script}','${B.brand}', true, null)`), 'error');
await check('asking for changes needs words', () => svc(() => q(`select brand_answer_script('${script}','${B.brand}', false, '')`)), 'error');
await check('brand asks for changes', () => svc(() => q(`select brand_answer_script('${script}','${B.brand}', false, 'shorter hook please')`)), 'ok');
await check('a new version goes back to the brand', () => svc(() => q(`update deliverables set content='https://x.test/s2', status='pending_brand', rejected_by=null, feedback=null where id='${script}'`)), 'ok');
await check('brand approves', () => svc(() => q(`select brand_answer_script('${script}','${B.brand}', true, null)`)), 'ok');
await check('now the creator sees it', () => sendAs('creatorB', `select * from deliverables where id='${script}'`), (r) => r.rows.length === 1);
await check('changing an approved script sends it back', () => svc(() => q(`update deliverables set content='https://x.test/s3' where id='${script}'`)), 'error');

// A creator cannot grant themselves another round.
const vid = (await svc(() => q(`insert into deliverables (brief_id, creator_id, type, content, status) values ('${B.b1}','${B.creator}','video','https://x.test/v1','pending_admin') returning id`))).rows[0].id;
await svc(() => q(`update deliverables set status='rejected', rejected_by='admin', feedback='fix' where id='${vid}'`));
await sendAs('creatorB', `update deliverables set content='https://x.test/v2', extra_round_allowed=true, paid_revisions=5 where id='${vid}'`);
await check('creator resubmission cannot set round fields', () => one(`select extra_round_allowed a, paid_revisions p, revision r from deliverables where id='${vid}'`), (r) => r.a === false && r.p === 0 && r.r === 2);

// Paid revision after approval.
await svc(() => q(`update deliverables set status='approved' where id='${vid}'`));
await check('a paid revision needs an amount', () => svc(() => q(`select open_paid_revision('${vid}', 0, 'new end card', 'ops-b@bcn.test')`)), 'error');
await check('paid revision opens', () => svc(() => q(`select open_paid_revision('${vid}', 750, 'new end card please', 'ops-b@bcn.test')`)), 'ok');
await check('and adds to what is owed', () => one(`select public.deal_total(t)::int v from brief_creator_tracking t where brief_id='${B.b1}' and creator_id='${B.creator}'`), (r) => r.v === 9250);
await check('and the video is back with the creator', () => one(`select status s from deliverables where id='${vid}'`), (r) => r.s === 'rejected');

// Brand approval of creators.
await svc(() => q(`insert into brief_plan (brief_id, final_delivery_on, approve_creators) values ('${B.b3}', current_date + 40, true) on conflict (brief_id) do update set approve_creators = true`));
await svc(() => q(`insert into brief_creators (brief_id, creator_id) values ('${B.b3}','${B.creator}') on conflict do nothing`));
const offer = () => svc(() => q(`insert into brief_creator_tracking (brief_id, creator_id, videos, rate_per_video, offer_state, offer_expires_at, updated_by) values ('${B.b3}','${B.creator}',1,1000,'offered', now() + interval '48 hours','x')`));
await check('no offer before the brand says yes', offer, 'error');
const approval = (await svc(() => q(`insert into brief_approvals (brief_id, creator_id, stage_label) values ('${B.b3}','${B.creator}','Creator') returning id`))).rows[0].id;
await check('no offer while the brand is deciding', offer, 'error');
await check('turning a creator down needs a reason', () => svc(() => q(`update brief_approvals set status='changes_requested' where id='${approval}'`)), 'error');
await svc(() => q(`update brief_approvals set status='approved', responded_at=now() where id='${approval}'`));
await check('offer goes once approved', offer, 'ok');

// Pause and resume move dates.
await svc(() => q(`update campaigns set due_on = current_date + 40 where id='${B.camp}'`));
await svc(() => q(`update campaigns set status='paused' where id='${B.camp}'`));
await db.exec(`set session_replication_role = replica`); await db.exec(`update campaigns set paused_at = now() - interval '5 days' where id='${B.camp}'`); await db.exec(`set session_replication_role = origin`);
const before = await one(`select c.due_on::text d, p.final_delivery_on::text f, t.offer_expires_at e from campaigns c, brief_plan p, brief_creator_tracking t where c.id='${B.camp}' and p.brief_id='${B.b1}' and t.brief_id='${B.b3}' and t.creator_id='${B.creator}'`);
await check('resume', () => svc(() => q(`select resume_campaign('${B.camp}')`)), 'ok');
await check('dates moved by the days on hold', () => one(`select (c.due_on - '${before.d}'::date) d, (p.final_delivery_on - '${before.f}'::date) f, extract(epoch from (t.offer_expires_at - '${new Date(before.e).toISOString()}'::timestamptz))::int e from campaigns c, brief_plan p, brief_creator_tracking t where c.id='${B.camp}' and p.brief_id='${B.b1}' and t.brief_id='${B.b3}' and t.creator_id='${B.creator}'`), (r) => r.d === 5 && r.f === 5 && r.e >= 5 * 86400 - 60);
await check('resuming a live campaign is refused', () => svc(() => q(`select resume_campaign('${B.camp}')`)), 'error');

// Cancel midway.
await check('cannot just cancel with unsettled creators', () => svc(() => q(`update campaigns set status='cancelled' where id='${B.camp}'`)), 'error');
await check('settlement must name every creator', () => svc(() => q(`select cancel_campaign_with_settlement('${B.camp}', '[]'::jsonb, 'brand cancelled', 'ops-b@bcn.test')`)), 'error');
await check('cancel with settlement', () => svc(() => q(`select cancel_campaign_with_settlement('${B.camp}', '[{"creator_id":"${B.creator}","amount":2000,"product_to_return":true}]'::jsonb, 'brand cancelled', 'ops-b@bcn.test')`)), 'ok');
await check('cancelled, settled and open offers withdrawn', () => one(`select c.status s, cc.settlement_amount a, cc.product_to_return p, (select count(*)::int from brief_creator_tracking t join briefs b on b.id=t.brief_id where b.campaign_id=c.id and t.offer_state in ('offered','countered')) o from campaigns c join campaign_creators cc on cc.campaign_id=c.id and cc.creator_id='${B.creator}' where c.id='${B.camp}'`), (r) => r.s === 'cancelled' && r.a === 2000 && r.p === true && r.o === 0);
await check('the settlement can still be paid after cancelling', () => svc(() => q(`update campaign_creators set settlement_paid_on=current_date - 1, settlement_reference='UTR12345' where campaign_id='${B.camp}' and creator_id='${B.creator}'`)), 'ok');

// Ad rights extensions.
await check('creator cannot read extensions directly', () => sendAs('creatorB', `select * from ad_rights_extensions`), 'error');
await svc(() => q(`update brief_creator_tracking set ad_rights_months=3, ad_rights_fee=1000 where brief_id='${B.b1}' and creator_id='${B.creator}'`));
const ext = (await svc(() => q(`insert into ad_rights_extensions (brief_id, creator_id, months, fee, proposed_by) values ('${B.b1}','${B.creator}',3,1500,'ops') returning id`))).rows[0].id;
await check('cannot pay before the creator agrees', () => svc(() => q(`update ad_rights_extensions set paid_on=current_date - 1, reference='UTR999' where id='${ext}'`)), 'error');
await check('creator agrees', () => svc(() => q(`update ad_rights_extensions set state='accepted', answered_at=now() where id='${ext}'`)), 'ok');
await check('cannot change the amount afterwards', () => svc(() => q(`update ad_rights_extensions set fee=1 where id='${ext}'`)), 'error');
await check('payment recorded once', () => svc(() => q(`update ad_rights_extensions set paid_on=current_date - 1, reference='UTR999' where id='${ext}'`)), 'ok');
await check('not twice', () => svc(() => q(`update ad_rights_extensions set paid_on=current_date - 2, reference='UTR998' where id='${ext}'`)), 'error');
await check('health check includes 0069', () => db.query(`select public.system_health_checks() as h`), (r) => r.rows[0].h.m0069 === true);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
