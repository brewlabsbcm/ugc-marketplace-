import { build } from './apply.mjs';

export const PFX = { A: 'aaaaaaaa', B: 'bbbbbbbb', P: 'cccccccc', D: 'dddddddd', S: 'eeeeeeee' };
export const id = (f, n) => `${PFX[f]}-0000-4000-8000-${String(n).padStart(12, '0')}`;
// n: 1 user(creator) 2 user(brand) 11 creator 21 brand 31 campaign 32 campaign2 41..44 briefs 51 script 52 video 61 invoice 62 invoice2 71 payment
export const F = (f) => ({
  f, uCreator: id(f, 1), uBrand: id(f, 2), creator: id(f, 11), brand: id(f, 21), camp: id(f, 31), camp2: id(f, 32),
  b1: id(f, 41), b2: id(f, 42), b3: id(f, 43), b4: id(f, 44), script: id(f, 51), video: id(f, 52), inv: id(f, 61), inv2: id(f, 62),
  amount: f === 'B' ? 7000 : 4000,
});
export const ACTORS = {
  anon:      { role: 'anon', claims: { role: 'anon' } },
  stranger:  { role: 'authenticated', claims: { sub: id('S', 1), role: 'authenticated', aud: 'authenticated', email: 'stranger@x.test', app_metadata: { provider: 'email' }, user_metadata: {} } },
  creatorP:  { role: 'authenticated', claims: { sub: id('P', 1), role: 'authenticated', aud: 'authenticated', email: 'pending@x.test', app_metadata: {}, user_metadata: {} }, fam: 'P', kind: 'creator' },
  creatorA:  { role: 'authenticated', claims: { sub: id('A', 1), role: 'authenticated', aud: 'authenticated', email: 'ca@x.test', app_metadata: {}, user_metadata: {} }, fam: 'A', kind: 'creator' },
  creatorB:  { role: 'authenticated', claims: { sub: id('B', 1), role: 'authenticated', aud: 'authenticated', email: 'cb@x.test', app_metadata: {}, user_metadata: {} }, fam: 'B', kind: 'creator' },
  brandA:    { role: 'authenticated', claims: { sub: id('A', 2), role: 'authenticated', aud: 'authenticated', email: 'ba@x.test', app_metadata: {}, user_metadata: {} }, fam: 'A', kind: 'brand' },
  brandB:    { role: 'authenticated', claims: { sub: id('B', 2), role: 'authenticated', aud: 'authenticated', email: 'bb@x.test', app_metadata: {}, user_metadata: {} }, fam: 'B', kind: 'brand' },
  admin:     { role: 'authenticated', claims: { sub: id('D', 1), role: 'authenticated', aud: 'authenticated', email: 'admin@x.test', app_metadata: {}, user_metadata: {} }, kind: 'admin' },
  service:   { role: 'service_role', claims: { role: 'service_role' }, kind: 'service' },
};

export function fixturesSQL() {
  const A = F('A'), B = F('B');
  let s = `
insert into auth.users (id, email, raw_user_meta_data) values
 ('${A.uCreator}','ca@x.test','{}'),('${B.uCreator}','cb@x.test','{}'),('${id('P',1)}','pending@x.test','{}'),
 ('${A.uBrand}','ba@x.test','{}'),('${B.uBrand}','bb@x.test','{}'),('${id('D',1)}','admin@x.test','{}'),('${id('S',1)}','stranger@x.test','{}');
insert into admins (user_id, email) values ('${id('D',1)}','admin@x.test');
`;
  const cat = `(select id from categories order by slug limit 1)`;
  for (const X of [A, B]) {
    const f = X.f;
    s += `
insert into creators (id, auth_user_id, full_name, city, phone, email, category_id, shoot_setup, turnaround, rate_band, status) values
 ('${X.creator}','${X.uCreator}','Creator ${f}','Mumbai','+91999999999${f==='A'?1:2}','c${f}@x.test',${cat},'phone','48h','under_10k','approved');
insert into creator_categories (creator_id, category_id) values ('${X.creator}', ${cat});
insert into brands (id, auth_user_id, name, contact_email, contact_phone) values ('${X.brand}','${X.uBrand}','Brand ${f}','b${f}@x.test','+9100000000${f==='A'?1:2}');
insert into campaigns (id, brand_id, name, status, owner_email, created_by) values
 ('${X.camp}','${X.brand}','Campaign ${f}','live','ops-${f}@bcn.test','staff-${f}@bcn.test'),
 ('${X.camp2}','${X.brand}','Campaign ${f}2','live','ops-${f}@bcn.test','staff-${f}@bcn.test');
insert into campaign_finance (campaign_id, creator_budget, brand_fee, updated_by) values ('${X.camp}', 50000, 20000, 'staff'),('${X.camp2}', 1, 1, 'staff');
insert into briefs (id, brand_id, title, created_by, campaign_id, shared_at, open_for_applications, origin, review_status, estimated_pay, max_budget, owner_email, creators_needed, videos_needed) values
 ('${X.b1}','${X.brand}','Brief ${f}1','staff','${X.camp}', now(), true, 'admin','approved','5000','10000','ops-${f}@bcn.test',3,1),
 ('${X.b3}','${X.brand}','Brief ${f}3','staff','${X.camp}', now(), true, 'admin','approved','5000','10000','ops-${f}@bcn.test',3,1),
 ('${X.b4}','${X.brand}','Brief ${f}4','staff','${X.camp}', now(), true, 'admin','approved','5000','10000','ops-${f}@bcn.test',3,1);
insert into briefs (id, brand_id, title, created_by, campaign_id, shared_at, open_for_applications, origin, review_status, estimated_pay, max_budget, owner_email) values
 ('${X.b2}','${X.brand}','Brief ${f}2 draft','brand@x','${X.camp2}', null, false, 'brand','draft','9000','9500','ops-${f}@bcn.test');
insert into brief_target_categories (brief_id, category_id) values ('${X.b1}', ${cat});
insert into brief_pricing (brief_id, creator_pay) values ('${X.b1}', ${X.amount+1000}),('${X.b3}', ${X.amount+1000}),('${X.b4}', ${X.amount+1000});
insert into brief_creators (brief_id, creator_id, decision, decided_at, commercial_rate, commercial_notes, mou_link) values ('${X.b1}','${X.creator}','accepted', now(), '${X.amount}', 'secret commercial note ${f}', 'https://mou.test/${f}');
insert into brief_creator_tracking (brief_id, creator_id, rate_per_video, videos, statics, offer_state, accepted_at, updated_by) values ('${X.b1}','${X.creator}',${X.amount},1,0,'accepted', now(), 'staff');
insert into campaign_creators (campaign_id, creator_id, agreement_file_path, agreement_sent_at, signed_file_path, signed_at, settlement_amount) values ('${X.camp}','${X.creator}','${X.creator}/agreement.pdf', now(), '${X.creator}/signed.pdf', now(), 123);
insert into deal_offers (brief_id, creator_id, from_party, videos, fee_per_video, created_by, outcome, decided_at) values ('${X.b1}','${X.creator}','bcn',1,${X.amount},'staff','accepted', now());
insert into brief_applications (brief_id, creator_id, message, suggested_fee, fee_reason) values ('${X.b3}','${X.creator}','hello', 6000, 'my reason is long enough');
insert into brief_approvals (brief_id, creator_id, stage_label, link, details) values ('${X.b1}','${X.creator}','Script','https://x.test/a','d');
insert into deliverables (id, brief_id, creator_id, type, content, status) values ('${X.script}','${X.b1}','${X.creator}','script','script text','approved');
insert into deliverables (id, brief_id, creator_id, type, content, status) values ('${X.video}','${X.b1}','${X.creator}','video','https://video.test/${f}','approved');
insert into video_comments (deliverable_id, brief_id, author, author_name, body) values ('${X.video}','${X.b1}','bcn','Staff','comment ${f}');
insert into creator_payout_details (creator_id, account_holder_name, bank_name, account_number, ifsc, pan_number, legal_name, billing_address_line1, billing_city, billing_state, billing_pincode, upi_id) values
 ('${X.creator}','Creator ${f}','HDFC Bank','12345678901${f==='A'?1:2}','HDFC0001234','ABCDE123${f==='A'?4:5}F','Creator ${f} Legal','1 Main Road','Mumbai','Maharashtra','400001','c${f.toLowerCase()}@upi');
insert into creator_shipping_addresses (creator_id, recipient_name, phone, address_line1, city, state, pincode) values ('${X.creator}','Creator ${f}','+919999999991','1 Ship Road','Mumbai','Maharashtra','400001');
insert into creator_social_profiles (creator_id, platform, handle, is_primary, follower_count) values ('${X.creator}','instagram','h${f}',true,1000);
insert into creator_sample_links (creator_id, url) values ('${X.creator}','https://sample.test/${f}');
insert into creator_agreement_acceptances (creator_id, agreement_version) values ('${X.creator}',1);
insert into creator_messages (brief_id, creator_id, author, body) values ('${X.b1}','${X.creator}','bcn','msg to creator ${f}');
insert into brief_messages (brief_id, author, body) values ('${X.b1}','bcn','msg to brand ${f}');
insert into brief_events (brief_id, creator_id, kind, actor, summary) values ('${X.b1}','${X.creator}','activity','staff','event ${f}');
insert into brief_reference_files (brief_id, path, name, size, content_type) values ('${X.b1}','${X.b1}/ref.png','ref.png',10,'image/png');
insert into admin_notes (creator_id, author, note) values ('${X.creator}','${id('D',1)}','private note about ${f}');
insert into email_log (to_email, subject, delivered, brief_id, creator_id, brand_id) values ('${f}@x.test','subj',true,'${X.b1}','${X.creator}','${X.brand}');
insert into creator_instagram (creator_id, claim_token, ig_user_id, username, access_token_enc) values ('${X.creator}','claim-${f}','ig${f}','user${f}','ENCTOKEN${f}');
insert into invoices (id, campaign_id, creator_id, number, subtotal, total) values ('${X.inv}','${X.camp}','${X.creator}','INV-${f}-1',${X.amount},${X.amount});
insert into invoices (id, campaign_id, creator_id, number, subtotal, total, status) values ('${X.inv2}','${X.camp}','${X.creator}','INV-${f}-2',${X.amount},${X.amount},'void');
insert into payments (invoice_id, amount, recorded_by) values ('${X.inv}',${X.amount},'staff');
`;
  }
  s += `
insert into creators (id, auth_user_id, full_name, city, phone, email, category_id, shoot_setup, turnaround, rate_band, status) values
 ('${id('P',11)}','${id('P',1)}','Creator P pending','Pune','+919999999993','cp@x.test',${cat},'phone','48h','under_10k','applied');
insert into creator_categories (creator_id, category_id) values ('${id('P',11)}', ${cat});
insert into brand_inquiries (company_name, contact_name, email, message) values ('Co','Person','p@co.test','hello');
insert into leads (name, brand_name, email, budget, message) values ('Lead','LeadBrand','lead@x.test','1,00,000','hi');
insert into staff_accounts (email, name, role, password_hash) values ('owner@bcn.test','Owner One','owner','HASH1'),('team@bcn.test','Team One','team','HASH2');
insert into system_events (level, source, message, fingerprint) values ('error','x','boom','fp1');
insert into rate_limit_hits (key, window_start, count) values ('k1', now(), 1);
insert into admin_session_cutoffs (email) values ('admin@x.test');
insert into storage.objects (bucket_id, name, owner, metadata) values
 ('agreements','${A.creator}/agreement.pdf',null,'{}'),('agreements','${B.creator}/agreement.pdf',null,'{}'),
 ('brief-references','${A.b1}/ref.png',null,'{}'),('brief-references','${B.b1}/ref.png',null,'{}');
`;
  return s;
}

export async function setup(migDir, log) {
  const { db, results } = await build(migDir, log);
  await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}', false)`);
  await db.exec(fixturesSQL());
  await db.exec(`select set_config('request.jwt.claims','', false)`);
  return { db, results };
}

export function classify(err) {
  if (!err) return 'OK';
  const m = err.message || String(err);
  if (/row-level security/i.test(m)) return 'RLS';
  if (/permission denied/i.test(m)) return 'GRANT';
  if (/violates (check|not-null|foreign key|unique)|duplicate key/i.test(m)) return 'CON';
  return 'TRG';
}

export async function run(db, actorKey, sql, { mode = 'full', pre = '' } = {}) {
  const a = ACTORS[actorKey];
  await db.exec('begin');
  try {
    if (mode === 'rls') await db.exec(`set local session_replication_role = replica`);
    await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}', true)`);
    if (pre) await db.exec(pre);
    if (mode === 'rls') await db.exec(`set local session_replication_role = replica`);
    await db.exec(`select set_config('request.jwt.claims', '${JSON.stringify(a.claims).replace(/'/g, "''")}', true)`);
    await db.exec(`set local role ${a.role}`);
    const r = await db.query(sql);
    return { ok: true, rows: r.rows, affected: r.affectedRows ?? r.rows.length };
  } catch (e) {
    return { ok: false, err: e.message, cls: classify(e), code: e.code };
  } finally {
    try { await db.exec('rollback'); } catch {}
  }
}

export function famCount(rows) {
  let a = 0, b = 0, g = 0, p = 0;
  for (const r of rows) {
    const t = Object.values(r).join('|');
    const hasA = t.includes('aaaaaaaa-0000'), hasB = t.includes('bbbbbbbb-0000'), hasP = t.includes('cccccccc-0000');
    if (hasA && !hasB) a++; else if (hasB && !hasA) b++; else if (hasA && hasB) { a++; b++; } else if (hasP) p++; else g++;
  }
  return { a, b, g, p };
}
