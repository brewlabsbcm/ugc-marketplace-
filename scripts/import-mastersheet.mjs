#!/usr/bin/env node
// Imports BCN's Creators Mastersheet into the platform, so admin shows
// the creators and campaigns as they stand: brands (ARKs, EZRA, Black Sand;
// HYOU already exists), each campaign as a brief, and every creator on it
// with their commercials, product, script, video and where they are. Needs
// migration 0044 (and 0045/0046).
//
// Creators go in as approved with no login: nothing is emailed, and they
// get access later through an invite. The input JSON is built from the
// sheet and holds personal data, so it is never committed: pass its path.
// Re-running skips whatever is already there. Without --apply it only
// reports what it would do.
//
// Usage:
//   node --env-file=.env.local scripts/import-mastersheet.mjs <file.json>
//   node --env-file=.env.local scripts/import-mastersheet.mjs <file.json> --apply
//   node --env-file=.env.local scripts/import-mastersheet.mjs --remove

import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Run with --env-file=.env.local (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}

const SOURCE = 'Creators Mastersheet';
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const now = new Date().toISOString();

function fail(label, error) {
  console.error(`${label}:`, error.message);
  process.exit(1);
}
async function must(label, query) {
  const { data, error } = await query;
  if (error) fail(label, error.code === '42703' ? { message: 'Apply migration 0044 first.' } : error);
  return data;
}

if (args.includes('--remove')) {
  // Briefs made by this import (their shortlists and deliverables cascade),
  // the brands it created that have no login and no other briefs, and the
  // imported creators that still have no login.
  const briefs = await must('Briefs', db.from('briefs').delete().eq('created_by', SOURCE).select('brand_id'));
  const brands = await must('Brands', db.from('brands').select('id, name').is('auth_user_id', null).is('contact_email', null));
  let brandCount = 0;
  for (const b of brands) {
    const { count } = await db.from('briefs').select('id', { count: 'exact', head: true }).eq('brand_id', b.id);
    if (count === 0) {
      await must(b.name, db.from('brands').delete().eq('id', b.id));
      brandCount += 1;
    }
  }
  const creators = await must('Creators', db.from('creators').delete().eq('source', SOURCE).is('auth_user_id', null).select('id'));
  console.log(`Removed ${briefs.length} briefs, ${brandCount} brands and ${creators.length} creators.`);
  process.exit(0);
}

const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Pass the JSON file to import.');
  process.exit(1);
}
const sheet = JSON.parse(readFileSync(file, 'utf8'));
const normal = (h) => h.toLowerCase().replace(/^@/, '').replace(/.*instagram\.com\//, '').replace(/[/?].*$/, '');

// ---------------------------------------------------------------- creators
const [categories, socials, imported] = await Promise.all([
  must('Categories', db.from('categories').select('id, slug')),
  must('Social profiles', db.from('creator_social_profiles').select('creator_id, handle').eq('platform', 'instagram')),
  must('Creators', db.from('creators').select('id, full_name').eq('source', SOURCE)),
]);
const categoryId = new Map(categories.map((c) => [c.slug, c.id]));
const creatorByHandle = new Map(socials.map((s) => [normal(s.handle), s.creator_id]));
const creatorByName = new Map(imported.map((c) => [c.full_name.toLowerCase(), c.id]));
const existingCreator = (p) => (p.instagram ? creatorByHandle.get(normal(p.instagram)) : creatorByName.get(p.full_name.toLowerCase()));

const newCreators = sheet.creators.filter((p) => !existingCreator(p));
const campaignRows = Object.values(sheet.campaigns).flat().length;
console.log(
  `${sheet.creators.length} creators in the file, ${newCreators.length} new; ${sheet.brands.length} brands; ` +
    `${Object.keys(sheet.campaigns).length} campaigns with ${campaignRows} creator places.`
);
if (!apply) {
  console.log('Dry run. Add --apply to import.');
  process.exit(0);
}

const idByKey = new Map();
for (const p of sheet.creators) {
  const found = existingCreator(p);
  if (found) {
    idByKey.set(p.key, found);
    continue;
  }
  const cats = (p.categories ?? []).map((slug) => categoryId.get(slug)).filter(Boolean);
  const row = await must(
    p.full_name,
    db
      .from('creators')
      .insert({
        full_name: p.full_name,
        city: p.city ?? null,
        phone: p.phone ?? null,
        email: p.email ?? null,
        languages: p.languages ?? [],
        gender: p.gender ?? null,
        rate_band: p.rate_band ?? null,
        turnaround: p.turnaround ?? null,
        category_id: cats[0] ?? null,
        status: 'approved',
        reviewed_at: now,
        source: SOURCE,
      })
      .select('id')
      .single()
  );
  const creator_id = row.id;
  idByKey.set(p.key, creator_id);
  const children = [
    [
      'creator_social_profiles',
      p.instagram
        ? [{ creator_id, platform: 'instagram', handle: normal(p.instagram), is_primary: true, follower_count: p.followers ?? null }]
        : [],
    ],
    ['creator_categories', cats.map((category_id) => ({ creator_id, category_id }))],
    ['creator_sample_links', p.sample_link ? [{ creator_id, url: p.sample_link }] : []],
    ['creator_payout_details', p.payout ? [{ creator_id, ...p.payout }] : []],
    ['creator_shipping_addresses', p.address ? [{ creator_id, ...p.address }] : []],
  ];
  for (const [table, list] of children) {
    if (list.length) await must(`${p.full_name} (${table})`, db.from(table).insert(list));
  }
}
console.log(`Creators: ${newCreators.length} added.`);

// ------------------------------------------------------------------ brands
const brandId = new Map();
for (const b of sheet.brands) {
  const found = await must(b.name, db.from('brands').select('id').ilike('name', b.name).limit(1));
  if (found.length) {
    brandId.set(b.name, found[0].id);
    continue;
  }
  const row = await must(b.name, db.from('brands').insert({ name: b.name, contact_email: null, status: 'active' }).select('id').single());
  brandId.set(b.name, row.id);
}

// ------------------------------------------------------------------ briefs
const r = sheet.resources ?? {};
const BRIEFS = {
  arks: {
    brand: 'ARKs',
    title: 'ARKs UGC videos',
    message:
      'UGC videos for ARKs. Each creator gets two ARKs products and makes two videos (three for some), ' +
      'within 5 to 10 days of receiving the products.',
    deliverables: '2 UGC videos per creator',
    videos_needed: 2,
    creators_needed: sheet.campaigns.arks.length,
    product_needed: true,
    product_units: 2,
    product_details: 'Two ARKs apparel pieces per creator, picked and sized for them.',
    reference_links: [r.fashion_guide, r.arks_workflow].filter(Boolean),
  },
  hyou: {
    brand: 'hyou',
    title: 'HYOU UGC videos',
    message: 'UGC videos for HYOU: one UGC video per creator.',
    deliverables: '1 UGC video per creator',
    videos_needed: 1,
    creators_needed: null,
    product_needed: false,
    product_units: null,
    product_details: null,
    reference_links: [],
  },
  ezra: {
    brand: 'EZRA',
    title: 'EZRA mandate',
    message: 'Creators lined up for the EZRA mandate: two videos per creator, with two products each.',
    deliverables: '2 UGC videos per creator',
    videos_needed: 2,
    creators_needed: null,
    product_needed: true,
    product_units: 2,
    product_details: null,
    reference_links: [],
  },
};
const briefId = {};
for (const [key, b] of Object.entries(BRIEFS)) {
  const brand_id = brandId.get(b.brand);
  const found = await must(b.title, db.from('briefs').select('id').eq('brand_id', brand_id).eq('title', b.title).limit(1));
  if (found.length) {
    briefId[key] = found[0].id;
    continue;
  }
  const { brand, ...fields } = b;
  const row = await must(
    b.title,
    db
      .from('briefs')
      .insert({
        ...fields,
        brand_id,
        created_by: SOURCE,
        origin: 'admin',
        review_status: 'approved',
        open_for_applications: false,
        content_format: ['reel'],
        required_platform: ['instagram'],
      })
      .select('id')
      .single()
  );
  briefId[key] = row.id;
}

// ------------------------------------------------- creators on each brief
async function place(key, creatorKey, link, deliverables = []) {
  const brief_id = briefId[key];
  const creator_id = idByKey.get(creatorKey);
  const existing = await must('Shortlist', db.from('brief_creators').select('creator_id').eq('brief_id', brief_id).eq('creator_id', creator_id));
  if (existing.length) return false;
  await must('Shortlist', db.from('brief_creators').insert({ brief_id, creator_id, ...link }));
  for (const d of deliverables) await must('Deliverable', db.from('deliverables').insert({ brief_id, creator_id, ...d }));
  return true;
}

let placed = 0;
for (const a of sheet.campaigns.arks) {
  // The For Ad Ops tab is the later stage, so its status wins over the
  // ARKs tab's when both are there.
  const done = (a.adops_status ?? a.sheet_status) === 'Video to AD OPS';
  const doneAt = a.video_date ? `${a.video_date}T12:00:00+05:30` : now;
  const scriptText = a.scripts.map((s, i) => `${i === 0 ? 'Script' : 'Final script'}: ${s}`).join('\n');
  const video = a.video_folder ?? a.videos[0];
  const deliverables = [];
  if (scriptText) deliverables.push({ type: 'script', content: scriptText, status: 'approved', admin_decided_at: now });
  if (video) {
    deliverables.push({
      type: 'video',
      content: video,
      status: done ? 'approved' : 'rejected',
      rejected_by: done ? null : 'brand',
      submitted_at: doneAt,
      admin_decided_at: now,
      brand_decided_at: now,
    });
  }
  const added = await place(
    'arks',
    a.key,
    {
      decision: 'accepted',
      decided_at: now,
      commercial_rate: a.total ? String(a.total) : null,
      commercials_agreed_at: a.total ? now : null,
      finalized_at: now,
      shipping_status: 'delivered',
      shipped_at: now,
      delivered_at: now,
      completed_at: done ? doneAt : null,
    },
    deliverables
  );
  if (added) placed += 1;
}
for (const h of sheet.campaigns.hyou) {
  const rejected = h.status === 'Client Reject';
  const added = await place('hyou', h.key, {
    decision: rejected ? 'rejected' : 'pending',
    decided_at: rejected ? now : null,
    commercial_rate: h.commercial ? String(h.commercial) : null,
  });
  if (added) placed += 1;
}
for (const e of sheet.campaigns.ezra) {
  if (await place('ezra', e.key, { decision: 'pending' })) placed += 1;
}
console.log(`Campaigns: ${placed} creator places added.`);
console.log('Done. See Admin → Brands & Briefs and Admin → Creators → Approved.');
