#!/usr/bin/env node
// Test accounts for a dry run of a whole campaign, so someone new can walk
// it end to end: two approved creators with logins (Instagram handles
// @bcn_dryrun_a and @bcn_dryrun_b, different turnarounds, a shipping
// address each). Emails are @example.com, a domain that never receives
// mail, so nothing reaches a real person. The test brand is made in the
// admin itself (Brands → New brand), as part of the dry run.
//
// --remove deletes everything from a dry run: brands named "Dry Run…"
// with their briefs (shortlists, deliverables and tracker rows go with
// them), the test creators, and all their logins.
//
// Usage:
//   node --env-file=.env.local scripts/dry-run.mjs
//   node --env-file=.env.local scripts/dry-run.mjs --remove

import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Run with --env-file=.env.local (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}

const SOURCE = 'Dry run';
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const now = new Date().toISOString();

const CREATORS = [
  {
    full_name: 'Dry Run Creator A',
    email: 'dryrun.creator.a@example.com',
    handle: 'bcn_dryrun_a',
    followers: 12400,
    city: 'Mumbai',
    turnaround: '3_5_days',
  },
  {
    full_name: 'Dry Run Creator B',
    email: 'dryrun.creator.b@example.com',
    handle: 'bcn_dryrun_b',
    followers: 5300,
    city: 'Bengaluru',
    turnaround: 'week_plus',
  },
];

async function must(label, query) {
  const { data, error } = await query;
  if (error) {
    console.error(`${label}:`, error.message);
    process.exit(1);
  }
  return data;
}

async function deleteLogin(userId) {
  if (!userId) return;
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) console.error('Could not delete a login:', error.message);
}

if (process.argv.includes('--remove')) {
  const brands = await must('Brands', db.from('brands').select('id, name, auth_user_id').ilike('name', 'Dry Run%'));
  for (const b of brands) {
    await must(b.name, db.from('briefs').delete().eq('brand_id', b.id));
    await must(b.name, db.from('brands').delete().eq('id', b.id));
    await deleteLogin(b.auth_user_id);
  }
  const creators = await must('Creators', db.from('creators').select('id, auth_user_id').eq('source', SOURCE));
  for (const c of creators) {
    await must('Creator', db.from('creators').delete().eq('id', c.id));
    await deleteLogin(c.auth_user_id);
  }
  console.log(`Removed ${brands.length} dry-run brand(s) with their briefs, and ${creators.length} test creator(s).`);
  process.exit(0);
}

const existing = await must('Creators', db.from('creators').select('email').eq('source', SOURCE));
if (existing.length) {
  console.log('Test creators already exist. Run with --remove first for a fresh start.');
  process.exit(0);
}

console.log('Test creator logins (sign in at /login):\n');
for (const c of CREATORS) {
  const password = `dryrun-${randomBytes(4).toString('hex')}`;
  const { data: created, error } = await db.auth.admin.createUser({ email: c.email, password, email_confirm: true });
  if (error || !created.user) {
    console.error(`${c.full_name}: could not create the login:`, error?.message);
    process.exit(1);
  }
  const row = await must(
    c.full_name,
    db
      .from('creators')
      .insert({
        auth_user_id: created.user.id,
        full_name: c.full_name,
        email: c.email,
        city: c.city,
        phone: '9000000000',
        languages: ['english', 'hindi'],
        turnaround: c.turnaround,
        status: 'approved',
        reviewed_at: now,
        password_set_at: now,
        source: SOURCE,
      })
      .select('id')
      .single()
  );
  await must(
    `${c.full_name} (Instagram)`,
    db.from('creator_social_profiles').insert({
      creator_id: row.id,
      platform: 'instagram',
      handle: c.handle,
      is_primary: true,
      follower_count: c.followers,
    })
  );
  await must(
    `${c.full_name} (address)`,
    db.from('creator_shipping_addresses').insert({
      creator_id: row.id,
      recipient_name: c.full_name,
      phone: '9000000000',
      address_line1: 'Test address, not a real one',
      city: c.city,
      state: 'Test',
      pincode: '400001',
    })
  );
  console.log(`  ${c.full_name}  @${c.handle}`);
  console.log(`    email:    ${c.email}`);
  console.log(`    password: ${password}\n`);
}
console.log('Done. Remove everything afterwards with --remove.');
