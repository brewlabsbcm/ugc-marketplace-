// Test logins for checking all three sides end to end: an owner and an
// internal-team admin, a brand, and an approved creator, plus one [TEST]
// campaign that links the brand and the creator. Everything is labelled
// [TEST] and comes out again with `remove`.
//
//   node scripts/test-accounts.mjs create you@gmail.com
//   node scripts/test-accounts.mjs remove you@gmail.com
//
// Emails are plus-addresses of the address given (you+bcn-owner@gmail.com
// and so on), so every sign-in code and notice reaches a real inbox, and
// each counts as its own email for the one-email-one-role rule. The address
// is an argument so no one's email is written into the repo. New passwords
// are printed once by `create` and not stored anywhere.
//
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from
// .env.staging.local only, and needs BCN_TARGET=staging in that file.

import { randomBytes, scryptSync } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Never reads .env.local, which can point at the live project. Staging keys
// go in .env.staging.local, and the script refuses to run without them.
try {
  process.loadEnvFile('.env.staging.local');
} catch {
  console.error('Missing .env.staging.local. This script only runs against the staging project.');
  process.exit(1);
}
if (process.env.NEXT_PUBLIC_SUPABASE_URL === undefined || process.env.BCN_TARGET !== 'staging') {
  console.error('Set BCN_TARGET=staging in .env.staging.local to confirm this is not the live project.');
  process.exit(1);
}

const [command, baseEmail] = process.argv.slice(2);
if (!['create', 'remove'].includes(command) || !/^[^@\s+]+@[^@\s]+\.[^@\s]+$/.test(baseEmail ?? '')) {
  console.error('Usage: node scripts/test-accounts.mjs create|remove you@gmail.com');
  process.exit(1);
}

const [local, domain] = baseEmail.toLowerCase().split('@');
const email = (tag) => `${local}+bcn-${tag}@${domain}`;
const EMAILS = { owner: email('owner'), finance: email('finance'), team: email('team'), brand: email('brand'), creator: email('creator') };
const TEST_SOURCE = 'test-accounts';
const BRAND_NAME = '[TEST] Brand';
const BRIEF_TITLE = '[TEST] Campaign';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** 20 characters from an unambiguous alphabet, with a digit and a symbol. */
function newPassword() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(18);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `${out}-${(randomBytes(1)[0] % 9) + 1}`;
}

/** Same `salt:hash` scrypt format as lib/admin/credentials.ts hashPassword. */
function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function must(result, what) {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

async function findAuthUser(address) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`list users: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === address);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function remove() {
  const { data: brands } = await db.from('brands').select('id').eq('contact_email', EMAILS.brand);
  for (const b of brands ?? []) {
    const { data: briefs } = await db.from('briefs').select('id').eq('brand_id', b.id);
    const ids = (briefs ?? []).map((x) => x.id);
    if (ids.length) {
      // Children first, for tables without a cascading foreign key.
      for (const table of ['brief_creator_tracking', 'brief_creators', 'brief_events', 'brief_messages', 'brief_approvals', 'deliverables', 'brief_applications', 'brief_target_categories', 'brief_reference_files']) {
        await db.from(table).delete().in('brief_id', ids);
      }
      must(await db.from('briefs').delete().in('id', ids), 'delete briefs');
    }
    must(await db.from('brands').delete().eq('id', b.id), 'delete brand');
  }
  must(await db.from('creators').delete().eq('source', TEST_SOURCE), 'delete creator');
  must(await db.from('staff_accounts').delete().in('email', [EMAILS.owner, EMAILS.finance, EMAILS.team]), 'delete staff');
  await db.from('admin_session_cutoffs').delete().in('email', [EMAILS.owner, EMAILS.finance, EMAILS.team]);
  for (const address of [EMAILS.brand, EMAILS.creator]) {
    const user = await findAuthUser(address);
    if (user) must(await db.auth.admin.deleteUser(user.id), `delete login ${address}`);
  }
  console.log('Removed every [TEST] account and record.');
}

async function create() {
  // Start clean, so running create twice gives fresh passwords, not duplicates.
  await remove();
  const passwords = { owner: newPassword(), finance: newPassword(), team: newPassword(), brand: newPassword(), creator: newPassword() };
  const now = new Date().toISOString();

  must(
    await db.from('staff_accounts').insert([
      { email: EMAILS.owner, name: '[TEST] Super Admin', role: 'super_admin', active: true, password_hash: hashPassword(passwords.owner), password_set_at: now, invited_by: 'scripts/test-accounts.mjs' },
      { email: EMAILS.finance, name: '[TEST] Finance', role: 'finance_hr', active: true, password_hash: hashPassword(passwords.finance), password_set_at: now, invited_by: 'scripts/test-accounts.mjs' },
      { email: EMAILS.team, name: '[TEST] Executor', role: 'executor', active: true, password_hash: hashPassword(passwords.team), password_set_at: now, invited_by: 'scripts/test-accounts.mjs' },
    ]),
    'create admin accounts'
  );

  const brandUser = must(
    await db.auth.admin.createUser({ email: EMAILS.brand, password: passwords.brand, email_confirm: true }),
    'create brand login'
  ).user;
  const brand = must(
    await db
      .from('brands')
      .insert({ auth_user_id: brandUser.id, name: BRAND_NAME, contact_email: EMAILS.brand, status: 'active', password_set_at: now })
      .select('id')
      .single(),
    'create brand'
  );

  const [{ data: category }, { data: style }] = await Promise.all([
    db.from('categories').select('id').eq('is_active', true).order('sort_order').limit(1).single(),
    db.from('content_styles').select('slug').eq('is_active', true).order('sort_order').limit(1).single(),
  ]);
  const creatorUser = must(
    await db.auth.admin.createUser({ email: EMAILS.creator, password: passwords.creator, email_confirm: true, user_metadata: { full_name: '[TEST] Creator' } }),
    'create creator login'
  ).user;
  const creator = must(
    await db
      .from('creators')
      .insert({
        auth_user_id: creatorUser.id,
        full_name: '[TEST] Creator',
        city: 'Mumbai',
        phone: '+91 90000 00000',
        email: EMAILS.creator,
        gender: 'prefer_not_to_say',
        age_group: '25_34',
        category_id: category.id,
        content_styles: [style.slug],
        languages: ['english', 'hindi'],
        equipment: ['smartphone_high_fps', 'ring_light'],
        turnaround: '3_5_days',
        status: 'approved',
        reviewed_at: now,
        password_set_at: now,
        source: TEST_SOURCE,
      })
      .select('id')
      .single(),
    'create creator'
  );
  must(await db.from('creator_categories').insert({ creator_id: creator.id, category_id: category.id }), 'creator category');
  must(
    await db.from('creator_social_profiles').insert({ creator_id: creator.id, platform: 'instagram', handle: 'bcn_test_creator', follower_count: 12000, is_primary: true }),
    'creator instagram'
  );

  const brief = must(
    await db
      .from('briefs')
      .insert({
        brand_id: brand.id,
        title: BRIEF_TITLE,
        message: 'Test campaign for checking the admin, brand and creator flows end to end. Not a real brief.',
        created_by: 'scripts/test-accounts.mjs',
        origin: 'admin',
        review_status: 'approved',
        shared_at: now,
        open_for_applications: false,
        deliverables: '1 UGC video per creator',
        content_format: ['reel'],
        required_platform: ['instagram'],
        creators_needed: 1,
        videos_needed: 1,
        product_needed: false,
        product_return: false,
        reference_links: [],
      })
      .select('id')
      .single(),
    'create campaign'
  );
  must(
    await db.from('brief_creators').insert({ brief_id: brief.id, creator_id: creator.id, decision: 'accepted', decided_at: now, commercial_rate: '1000' }),
    'add creator to campaign'
  );

  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  console.log(`Created. Passwords are shown once; keep them somewhere safe.

  Super Admin   ${EMAILS.owner}   ${passwords.owner}
  Finance + HR  ${EMAILS.finance}   ${passwords.finance}
  Executor      ${EMAILS.team}   ${passwords.team}
  Brand         ${EMAILS.brand}   ${passwords.brand}
  Creator       ${EMAILS.creator}   ${passwords.creator}

  Log in at ${site}/login (or http://localhost:3000/login locally).
  Admin sign-in emails a 6-digit code to that address.
  Campaign "${BRIEF_TITLE}" links "${BRAND_NAME}" and "[TEST] Creator".
  Remove all of it: node scripts/test-accounts.mjs remove ${baseEmail}`);
}

(command === 'create' ? create() : remove()).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
