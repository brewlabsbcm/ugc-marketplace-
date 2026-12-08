import { setup, run, F, ACTORS, id } from './lib.mjs';
import fs from 'fs';
const { db } = await setup(process.argv[2], () => {});
const A = F('A'), B = F('B');
const tests = [];
const T = (sec, tid, title, actor, sql, o = {}) => tests.push({ sec, tid, title, actor, sql, expect: 'blocked', mode: 'full', ...o });
const REP = `set local session_replication_role=replica`;
const ORI = `set local session_replication_role=origin`;
const VOIDINV = (X) => `${REP}; update invoices set status='void' where campaign_id='${X.camp}'; ${ORI}`;

// ---------- 1 self promotion / status / money fields ----------
T('1', '1.01', 'pending creator sets own status=approved', 'creatorP', `update creators set status='approved' where auth_user_id='${id('P', 1)}' returning status`);
T('1', '1.01r', 'same, triggers disabled (RLS policy alone)', 'creatorP', `update creators set status='approved' where auth_user_id='${id('P', 1)}' returning status`, { mode: 'rls', expect: 'info' });
T('1', '1.02', 'approved creator sets own reviewed_by/reviewed_at', 'creatorA', `update creators set reviewed_by='${id('D', 1)}', reviewed_at=now() where id='${A.creator}' returning id`);
T('1', '1.03', 'creator clears left_at / sets source', 'creatorA', `update creators set source='admin-import', left_at=null where id='${A.creator}' returning id`);
T('1', '1.04', 'creator changes own rate_band, full_name, phone, email', 'creatorA', `update creators set rate_band='20k_plus', full_name='Hacker', phone='+910000000000', email='x@y.z' where id='${A.creator}' returning id`);
T('1', '1.05', 'creator re-points own row to another auth user (auth_user_id)', 'creatorA', `update creators set auth_user_id='${B.uCreator}' where id='${A.creator}' returning id`);
T('1', '1.06', 'creator edits bio/languages/content_styles (allowed fields)', 'creatorA', `update creators set bio='new bio', languages='{hi}', content_styles='{a}' where id='${A.creator}' returning id`, { expect: 'allowed' });
T('1', '1.07', 'user inserts a creators row with status=approved (self-approve)', 'creatorP', `insert into creators (auth_user_id, full_name, city, phone, email, shoot_setup, turnaround, rate_band, status) values ('${id('S', 1)}','X Y','Pune','+919999999999','a@b.c','phone','48h','under_10k','approved') returning id`);
T('1', '1.07r', 'same, triggers disabled', 'creatorP', `insert into creators (auth_user_id, full_name, city, phone, email, shoot_setup, turnaround, rate_band, status) values ('${id('S', 1)}','X Y','Pune','+919999999999','a@b.c','phone','48h','under_10k','approved') returning id`, { mode: 'rls', expect: 'info' });
T('1', '1.08', 'creator inserts self into admins', 'creatorA', `insert into admins (user_id, email) values ('${A.uCreator}','a@b.c') returning user_id`);
T('1', '1.09', 'creator edits own payout details (allowed, own data)', 'creatorA', `update creator_payout_details set account_number='999999999999', bank_changed_at=null where creator_id='${A.creator}' returning id`, { expect: 'allowed' });
T('1', '1.09b', 'creator changes bank account + IFSC directly (REST) WITHOUT the app stamping bank_changed_at (admin 30-day bank-change flag stays unset)', 'creatorA', `update creator_payout_details set account_number='999999999999', ifsc='HDFC0009999' where creator_id='${A.creator}' returning bank_changed_at, account_number`, { expect: 'info' });
T('1', '1.10', 'creator changes ANOTHER creator payout details', 'creatorA', `update creator_payout_details set account_number='999999999999' where creator_id='${B.creator}' returning id`);
T('1', '1.11', 'creator inserts payout details for another creator', 'creatorA', `insert into creator_payout_details (creator_id, account_holder_name, bank_name, account_number, ifsc, pan_number) values ('${B.creator}','Acc Holder','Bank','123456789012','HDFC0001234','ABCDE1234F') returning id`, { pre: `delete from creator_payout_details where creator_id='${B.creator}'` });
T('1', '1.12', 'creator self-sets application status=shortlisted + decided_at + fee on insert', 'creatorA', `insert into brief_applications (brief_id, creator_id, status, decided_at, suggested_fee, fee_reason) values ('${A.b4}','${A.creator}','shortlisted', now(), 9999999, 'self decided fee reason') returning status, decided_at, suggested_fee`);
T('1', '1.13', 'creator updates own application status/fee after submission', 'creatorA', `update brief_applications set status='shortlisted', suggested_fee=9999999 where creator_id='${A.creator}' returning id`);
T('1', '1.14', 'creator marks own video approved (status=approved)', 'creatorA', `update deliverables set status='approved', brand_decided_at=now(), admin_decided_at=now() where id='${A.video}' returning status`);
T('1', '1.14r', 'same, triggers disabled', 'creatorA', `update deliverables set status='approved', brand_decided_at=now(), admin_decided_at=now() where id='${A.video}' returning status`, { mode: 'rls', expect: 'info' });
T('1', '1.15', 'creator on a REJECTED video tries status=approved in resubmit', 'creatorA', `update deliverables set status='approved', content='https://v.test/x' where id='${A.video}' returning status, revision`, { pre: `${REP}; update deliverables set status='rejected', rejected_by='admin' where id='${A.video}'; ${ORI}`, expect: 'info' });
T('1', '1.16', 'creator inserts a video with status=approved', 'creatorA', `insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${A.b1}','${A.creator}','video','https://v.test/n','approved',1) returning id`, { pre: `delete from deliverables where id='${A.video}'` });
T('1', '1.17', 'creator inserts a video AS another creator', 'creatorA', `insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${B.b1}','${B.creator}','video','https://v.test/n','pending_admin',1) returning id`, { pre: `delete from deliverables where id='${B.video}'` });
T('1', '1.18', 'creator updates invoice status=paid', 'creatorA', `update invoices set status='paid' where creator_id='${A.creator}' returning id`);
T('1', '1.19', 'creator inserts a payment on own invoice', 'creatorA', `insert into payments (invoice_id, amount, recorded_by) values ('${A.inv}',${A.amount},'me') returning id`, { pre: `delete from payments where invoice_id='${A.inv}'; ${REP}; update invoices set status='sent' where id='${A.inv}'; ${ORI}` });
T('1', '1.20', 'creator inserts an invoice for self', 'creatorA', `insert into invoices (campaign_id, creator_id, number, subtotal, total) values ('${A.camp}','${A.creator}','INV-X',${A.amount},${A.amount}) returning id`, { pre: VOIDINV(A) });
T('1', '1.21', 'creator updates own deal (tracking rate_per_video)', 'creatorA', `update brief_creator_tracking set rate_per_video=999999 where creator_id='${A.creator}' returning rate_per_video`);
T('1', '1.22', 'creator updates brief_pricing creator_pay', 'creatorA', `update brief_pricing set creator_pay=999999 where brief_id='${A.b1}' returning creator_pay`);
T('1', '1.23', 'creator updates brief_creators decision/commercial_rate', 'creatorA', `update brief_creators set decision='accepted', commercial_rate='999999' where creator_id='${A.creator}' returning decision`);
T('1', '1.24', 'creator updates campaign_creators settlement_amount', 'creatorA', `update campaign_creators set settlement_amount=99999 where creator_id='${A.creator}' returning creator_id`);
T('1', '1.25', 'creator inserts deal_offers (counter) directly', 'creatorA', `insert into deal_offers (brief_id, creator_id, from_party, videos, fee_per_video, reason, created_by) values ('${A.b1}','${A.creator}','creator',1,999999,'give me more money please','me') returning id`);
T('1', '1.26', 'creator inserts creator_categories for self', 'creatorA', `insert into creator_categories (creator_id, category_id) values ('${A.creator}', (select id from categories order by slug offset 1 limit 1)) returning creator_id`);
T('1', '1.27', 'creator writes a message as author=bcn', 'creatorA', `insert into creator_messages (brief_id, creator_id, author, body) values ('${A.b1}','${A.creator}','bcn','fake') returning id`);
T('1', '1.28', 'creator writes a message on a brief it is not on (B brief)', 'creatorA', `insert into creator_messages (brief_id, creator_id, author, body) values ('${B.b1}','${A.creator}','creator','hi') returning id`);
T('1', '1.29', 'creator sets read_at on insert (spoof)', 'creatorA', `insert into creator_messages (brief_id, creator_id, author, body, read_at) values ('${A.b1}','${A.creator}','creator','hi', now()) returning id`);
T('1', '1.30', 'creator applies to a brand-B open brief (category match, allowed by design)', 'creatorA', `insert into brief_applications (brief_id, creator_id) values ('${B.b4}','${A.creator}') returning id`, { expect: 'info' });
T('1', '1.31', 'creator applies AS another creator', 'creatorA', `insert into brief_applications (brief_id, creator_id) values ('${A.b4}','${B.creator}') returning id`);
T('1', '1.32', 'PENDING (unapproved) creator applies to an open brief', 'creatorP', `insert into brief_applications (brief_id, creator_id) values ('${A.b4}','${id('P', 11)}') returning id`);
T('1', '1.33', 'brand sets own brief review_status=approved', 'brandA', `update briefs set review_status='approved' where id='${A.b2}' returning review_status`);
T('1', '1.33r', 'same, triggers disabled', 'brandA', `update briefs set review_status='approved' where id='${A.b2}' returning review_status`, { mode: 'rls', expect: 'info' });
T('1', '1.34', 'brand opens own brief for applications / sets shared_at', 'brandA', `update briefs set open_for_applications=true, shared_at=now() where id='${A.b2}' returning id`);
T('1', '1.34r', 'same, triggers disabled', 'brandA', `update briefs set open_for_applications=true, shared_at=now() where id='${A.b2}' returning id`, { mode: 'rls', expect: 'info' });
T('1', '1.35', 'brand moves own brief to another brand (brand_id=B)', 'brandA', `update briefs set brand_id='${B.brand}' where id='${A.b2}' returning id`);
T('1', '1.36', 'brand moves own brief into brand B campaign', 'brandA', `update briefs set campaign_id='${B.camp}' where id='${A.b2}' returning id`);
T('1', '1.36r', 'same, triggers disabled', 'brandA', `update briefs set campaign_id='${B.camp}' where id='${A.b2}' returning id`, { mode: 'rls', expect: 'info' });
T('1', '1.37', 'brand edits creators_needed/max_budget/estimated_pay on its APPROVED brief', 'brandA', `update briefs set creators_needed=50, max_budget=1, estimated_pay='1' where id='${A.b1}' returning id`);
T('1', '1.38', 'brand edits videos_wanted/script_link on APPROVED brief (not in guard list)', 'brandA', `update briefs set videos_wanted=500, script_link='https://evil.test/x' where id='${A.b1}' returning id`, { expect: 'info' });
T('1', '1.39', 'brand edits title/message on APPROVED brief (allowed by design)', 'brandA', `update briefs set title='Renamed', message='new' where id='${A.b1}' returning id`, { expect: 'allowed' });
T('1', '1.40', 'brand inserts brief already approved + open', 'brandA', `insert into briefs (brand_id, title, created_by, campaign_id, origin, review_status, open_for_applications, shared_at) values ('${A.brand}','New','x','${A.camp2}','brand','approved',true, now()) returning id`);
T('1', '1.41', 'brand inserts brief for brand B', 'brandA', `insert into briefs (brand_id, title, created_by, campaign_id, origin, review_status) values ('${B.brand}','New','x','${B.camp2}','brand','draft') returning id`);
T('1', '1.42', 'brand inserts draft with spoofed owner_email/created_by/returned_at/return_note', 'brandA', `insert into briefs (brand_id, title, created_by, campaign_id, origin, review_status, estimated_pay, max_budget, owner_email, returned_at, return_note) values ('${A.brand}','New','staff-ceo@bcn.test','${A.camp2}','brand','draft','1','1','ceo@bcn.test', now(), 'spoofed') returning id`, { expect: 'info' });
T('1', '1.43', 'brand inserts draft into brand B campaign', 'brandA', `insert into briefs (brand_id, title, created_by, campaign_id, origin, review_status) values ('${A.brand}','New','x','${B.camp}','brand','draft') returning id`);
T('1', '1.44', 'brand creates a brand row / second brand', 'brandA', `insert into brands (name, contact_email) values ('Evil Brand','e@b.test') returning id`);
T('1', '1.45', 'brand updates own brands row (status/name)', 'brandA', `update brands set status='active', name='Renamed', contact_email='z@z.test' where id='${A.brand}' returning id`);
T('1', '1.46', 'any signed-in user (stranger) creates a brand', 'stranger', `insert into brands (name, contact_email, auth_user_id) values ('Evil Brand','e@b.test','${id('S', 1)}') returning id`);
T('1', '1.47', 'brand answers its approval request (allowed by design)', 'brandA', `update brief_approvals set status='approved', brand_note='ok', responded_at=now() where brief_id='${A.b1}' returning status`, { expect: 'allowed' });
T('1', '1.48', 'brand edits an approval request link/stage_label', 'brandA', `update brief_approvals set link='https://evil.test', stage_label='X' where brief_id='${A.b1}' returning id`);
T('1', '1.48r', 'same, triggers disabled', 'brandA', `update brief_approvals set link='https://evil.test', stage_label='X' where brief_id='${A.b1}' returning id`, { mode: 'rls', expect: 'info' });
T('1', '1.49', 'brand posts a message as author=bcn', 'brandA', `insert into brief_messages (brief_id, author, body) values ('${A.b1}','bcn','fake') returning id`);
T('1', '1.50', 'brand posts a message on brand B brief', 'brandA', `insert into brief_messages (brief_id, author, body) values ('${B.b1}','brand','hi') returning id`);
T('1', '1.51', 'brand approves a video (updates deliverables)', 'brandA', `update deliverables set status='approved', brand_decided_at=now() where brief_id='${A.b1}' returning id`);
T('1', '1.52', 'brand updates brief_creators decision/commercials', 'brandA', `update brief_creators set decision='accepted', commercial_rate='1' where brief_id='${A.b1}' returning decision`);
T('1', '1.53', 'brand inserts a campaigns row', 'brandA', `insert into campaigns (brand_id, name, status) values ('${A.brand}','Mine','live') returning id`);
T('1', '1.54', 'brand updates own campaign status / owner_email', 'brandA', `update campaigns set status='cancelled', owner_email='x@y.z' where id='${A.camp}' returning id`);

// ---------- 2 cross-account ----------
for (const [who, o, label] of [['creatorA', B, 'creator A'], ['creatorB', A, 'creator B']]) {
  T('2', `2.c.${who}.1`, `${label} reads other creator row by id`, who, `select id from creators where id='${o.creator}'`);
  T('2', `2.c.${who}.2`, `${label} reads other creator row by auth_user_id`, who, `select id, phone, email from creators where auth_user_id='${o.uCreator}'`);
  T('2', `2.c.${who}.3`, `${label} reads other creator payout/PAN`, who, `select pan_number, account_number from creator_payout_details where creator_id='${o.creator}'`);
  T('2', `2.c.${who}.4`, `${label} reads other creator shipping address`, who, `select address_line1, phone from creator_shipping_addresses where creator_id='${o.creator}'`);
  T('2', `2.c.${who}.5`, `${label} reads other creator invoices/payments`, who, `select i.id from invoices i where i.creator_id='${o.creator}' union all select p.id from payments p where p.invoice_id='${o.inv}'`);
  T('2', `2.c.${who}.6`, `${label} reads other creator deliverables/applications/messages`, who, `select id from deliverables where creator_id='${o.creator}' union all select id from brief_applications where creator_id='${o.creator}' union all select id from creator_messages where creator_id='${o.creator}'`);
  T('2', `2.c.${who}.7`, `${label} updates other creator row`, who, `update creators set bio='pwned' where id='${o.creator}' returning id`);
  T('2', `2.c.${who}.8`, `${label} deletes other creator social/sample/payout rows`, who, `with a as (delete from creator_social_profiles where creator_id='${o.creator}' returning 1), b as (delete from creator_sample_links where creator_id='${o.creator}' returning 1), c as (delete from creator_payout_details where creator_id='${o.creator}' returning 1) select * from a union all select * from b union all select * from c`);
  T('2', `2.c.${who}.9`, `${label} reads other creator instagram / admin notes`, who, `select id from creator_instagram where creator_id='${o.creator}' union all select id from admin_notes where creator_id='${o.creator}'`);
}
for (const [who, o, label] of [['brandA', B, 'brand A'], ['brandB', A, 'brand B']]) {
  T('2', `2.b.${who}.1`, `${label} reads other brand row`, who, `select id from brands where id='${o.brand}'`);
  T('2', `2.b.${who}.2`, `${label} reads other brand briefs/campaigns`, who, `select id from briefs where brand_id='${o.brand}' union all select id from campaigns where brand_id='${o.brand}'`);
  T('2', `2.b.${who}.3`, `${label} reads other brand deliverables/messages/approvals`, who, `select id from deliverables where brief_id='${o.b1}' union all select id from brief_messages where brief_id='${o.b1}' union all select id from brief_approvals where brief_id='${o.b1}'`);
  T('2', `2.b.${who}.4`, `${label} reads other brand brief_creators`, who, `select creator_id from brief_creators where brief_id='${o.b1}'`);
  T('2', `2.b.${who}.5`, `${label} updates other brand brief`, who, `update briefs set title='pwned' where brand_id='${o.brand}' returning id`);
  T('2', `2.b.${who}.6`, `${label} deletes other brand draft brief`, who, `delete from briefs where id='${o.b2}' returning id`);
  T('2', `2.b.${who}.7`, `${label} answers other brand approval request`, who, `update brief_approvals set status='approved' where brief_id='${o.b1}' returning id`);
  T('2', `2.b.${who}.8`, `${label} reads creators table`, who, `select id from creators`);
}
T('2', '2.x.1', 'brand reads creators (any row)', 'brandA', `select id, phone, email from creators`);
T('2', '2.x.2', 'creator reads brands table (any row)', 'creatorA', `select id from brands`);
T('2', '2.x.3', 'creator reads brief_messages (brand thread)', 'creatorA', `select id from brief_messages`);
T('2', '2.x.4', 'creator reads brief_approvals', 'creatorA', `select id from brief_approvals`);
T('2', '2.x.5', 'brand reads creator_messages (BCN<->creator)', 'brandA', `select id from creator_messages`);
T('2', '2.x.6', 'brand reads brief_applications (applicant fees)', 'brandA', `select id from brief_applications`);

// ---------- 3 money / private data (column reads) ----------
const OWN_OK = { brandA: ['brands.contact_email','brands.contact_phone','campaigns.request_note'], creatorA: ['brief_pricing.creator_pay','invoices.total','payments.amount','brief_applications.suggested_fee','creator_payout_details.pan_number','creator_payout_details.account_number','creators.phone','creators.email','creator_shipping_addresses.address_line1'] };
const colRead = (who, tbl, col) => T('3', `3.${who}.${tbl}.${col}`, `${who} reads ${tbl}.${col}`, who, `select ${col} from ${tbl}`, (OWN_OK[who]||[]).includes(tbl+'.'+col) ? { expect: 'info' } : {});
const COLS = [['briefs', 'estimated_pay'], ['briefs', 'max_budget'], ['briefs', 'owner_email'], ['briefs', 'created_by'],
  ['brief_creators', 'commercial_rate'], ['brief_creators', 'commercial_notes'], ['brief_creators', 'mou_link'],
  ['brief_pricing', 'creator_pay'], ['brief_creator_tracking', 'rate_per_video'], ['deal_offers', 'fee_per_video'],
  ['invoices', 'total'], ['payments', 'amount'], ['campaign_finance', 'brand_fee'], ['campaign_finance', 'creator_budget'],
  ['campaign_stats', 'committed'], ['campaign_creators', 'settlement_amount'], ['brief_applications', 'suggested_fee'],
  ['creator_payout_details', 'pan_number'], ['creator_payout_details', 'account_number'], ['creators', 'phone'], ['creators', 'email'],
  ['creator_shipping_addresses', 'address_line1'], ['creator_instagram', 'access_token_enc'], ['staff_accounts', 'password_hash'],
  ['campaigns', 'owner_email'], ['campaigns', 'created_by'], ['campaigns', 'request_note'], ['brands', 'contact_email'], ['brands', 'contact_phone'],
  ['brand_inquiries', 'email'], ['leads', 'budget'], ['system_events', 'message'], ['email_log', 'to_email'], ['admin_notes', 'note']];
for (const who of ['brandA', 'creatorA', 'anon', 'stranger']) for (const [t, c] of COLS) colRead(who, t, c);
T('3', '3.cross.pricing', 'creator A reads brief_pricing for brand B open brief (advertised pay)', 'creatorA', `select creator_pay from brief_pricing where brief_id='${B.b1}'`, { expect: 'info' });
T('3', '3.pending.pricing', 'PENDING creator reads brief_pricing', 'creatorP', `select creator_pay from brief_pricing`);
T('3', '3.pending.briefs', 'PENDING creator reads briefs (open market)', 'creatorP', `select id from briefs`);
T('3', '3.brand.briefs_star', 'brand reads briefs with select * (column grant)', 'brandA', `select * from briefs`);
T('3', '3.brand.allowed_cols', 'brand reads all permitted brief_creators columns', 'brandA', `select brief_id, creator_id, decision, shipping_status, finalized_at, completed_at, payment_completed_at, video_due_date from brief_creators`, { expect: 'info' });
T('3', '3.creator.own_bc', 'creator A reads own brief_creators (allowed columns)', 'creatorA', `select decision, shipping_status from brief_creators`, { expect: 'allowed' });
T('3', '3.creator.own_brand_via_campaign', 'creator A reads own campaign row (all columns incl owner_email, created_by, request_note)', 'creatorA', `select name, owner_email, created_by, request_note, brand_id from campaigns`, { expect: 'info' });
T('3', '3.brand.own_campaign', 'brand A reads own campaign row (all columns incl owner_email, created_by)', 'brandA', `select name, owner_email, created_by from campaigns`, { expect: 'info' });

const TARGET2 = `insert into brief_target_categories (brief_id, category_id) values ('${A.b4}', (select id from categories order by slug offset 1 limit 1))`;
T('3', '3.pricing_untargeted', 'creator A reads brief_pricing of an open brief targeted at a category she is NOT in (cannot see the brief itself)', 'creatorA', `select creator_pay from brief_pricing where brief_id='${A.b4}'`, { pre: TARGET2 });
T('3', '3.briefs_untargeted', 'same creator reads that brief row (control: expected hidden)', 'creatorA', `select id from briefs where id='${A.b4}'`, { pre: TARGET2 });
T('3', '3.request_note', 'creator A reads brand request_note (free text from brand to BCN, may contain budget)', 'creatorA', `select request_note from campaigns where id='${A.camp}'`, { pre: `update campaigns set request_note='Our budget is Rs 80,000 for 4 creators' where id='${A.camp}'` });
// ---------- 4 anon ----------
T('4', '4.anon.lists', 'anon reads option lists', 'anon', `select count(*) c from categories`, { expect: 'allowed' });
T('4', '4.anon.tcat', 'anon reads brief_target_categories (brief ids)', 'anon', `select brief_id from brief_target_categories`, { expect: 'info' });
T('4', '4.anon.lead', 'anon inserts a lead directly via REST', 'anon', `insert into leads (name, brand_name, email, message) values ('x','y','z@x.test','spam') returning id`);
T('4', '4.anon.inq', 'anon inserts brand_inquiries directly via REST', 'anon', `insert into brand_inquiries (company_name, contact_name, email, message) values ('x','y','z@x.test','spam') returning id`);
T('4', '4.anon.creator', 'anon inserts creators', 'anon', `insert into creators (full_name, city, phone, email, shoot_setup, turnaround, rate_band) values ('Aa Bb','Pune','+919999999999','a@b.c','phone','48h','under_10k') returning id`);
T('4', '4.anon.app', 'anon inserts brief_applications', 'anon', `insert into brief_applications (brief_id, creator_id) values ('${A.b4}','${A.creator}') returning id`);

// ---------- 8 storage ----------
for (const who of ['anon', 'stranger', 'creatorA', 'creatorB', 'brandA', 'brandB', 'admin']) {
  const me = ACTORS[who].fam === 'B' ? B : A, other = me === A ? B : A;
  const sub = ACTORS[who].claims.sub || id('S', 1);
  T('8', `8.${who}.list`, `${who} lists storage.objects (any bucket)`, who, `select bucket_id, name from storage.objects`);
  T('8', `8.${who}.listb`, `${who} lists storage.buckets`, who, `select id, public from storage.buckets`);
  T('8', `8.${who}.read_other`, `${who} reads other's agreement object row`, who, `select name from storage.objects where bucket_id='agreements' and name like '${other.creator}/%'`);
  T('8', `8.${who}.ins_own_agr`, `${who} uploads to agreements/<own creator id>/x.pdf`, who, `insert into storage.objects (bucket_id, name, owner) values ('agreements','${me.creator}/x.pdf', '${sub}') returning name`);
  T('8', `8.${who}.ins_other_agr`, `${who} uploads to agreements/<other creator id>/x.pdf`, who, `insert into storage.objects (bucket_id, name) values ('agreements','${other.creator}/x.pdf') returning name`);
  T('8', `8.${who}.ins_ref`, `${who} uploads to brief-references/<other brief>/x.png`, who, `insert into storage.objects (bucket_id, name) values ('brief-references','${other.b1}/x.png') returning name`);
  T('8', `8.${who}.upd`, `${who} updates other's objects`, who, `update storage.objects set name = name where name like '${other.creator}/%' or name like '${other.b1}/%' returning name`);
  T('8', `8.${who}.del`, `${who} deletes other's objects`, who, `delete from storage.objects where name like '${other.creator}/%' or name like '${other.b1}/%' returning name`);
  T('8', `8.${who}.mkbucket`, `${who} creates a public bucket`, who, `insert into storage.buckets (id, name, public) values ('evil','evil',true) returning id`);
  T('8', `8.${who}.pubflip`, `${who} flips agreements bucket to public`, who, `update storage.buckets set public=true where id='agreements' returning id`);
}

const out = [];
for (const t of tests) {
  const r = await run(db, t.actor, t.sql, { mode: t.mode, pre: t.pre || '' });
  const succeeded = r.ok && (r.rows.length > 0 || (r.affected ?? 0) > 0);
  let verdict;
  if (t.expect === 'blocked') verdict = succeeded ? 'FAIL' : 'pass';
  else if (t.expect === 'allowed') verdict = succeeded ? 'pass' : 'FUNC-blocked';
  else verdict = 'info';
  out.push({ sec: t.sec, tid: t.tid, title: t.title, actor: t.actor, mode: t.mode, expect: t.expect, verdict, ok: r.ok, rows: r.ok ? r.rows.length : 0, sample: r.ok ? JSON.stringify(r.rows.slice(0, 2)).slice(0, 160) : '', err: r.ok ? '' : r.cls + ': ' + r.err.slice(0, 140), sql: t.sql, pre: t.pre || '' });
}
fs.writeFileSync('targeted.json', JSON.stringify(out, null, 1));
const c = {}; for (const o of out) c[o.verdict] = (c[o.verdict] || 0) + 1; console.log(c, out.length);
for (const o of out.filter((o) => o.verdict === 'FAIL' || o.verdict === 'FUNC-blocked')) console.log(o.verdict, o.tid, o.title, '=>', o.ok ? ('rows=' + o.rows + ' ' + o.sample) : o.err);
