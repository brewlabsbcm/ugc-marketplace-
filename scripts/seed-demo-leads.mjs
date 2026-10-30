#!/usr/bin/env node
// Demo leads for admin's Brands & Briefs → Leads tab: six enquiries as if
// sent from the landing page's contact form, a mix of new, contacted and
// closed. Needs migration 0042 (the `leads` table). Emails are
// @demo-seed.example.com, so nothing is ever delivered. Safe to run more
// than once.
//
// Usage:
//   node --env-file=.env.local scripts/seed-demo-leads.mjs
//   node --env-file=.env.local scripts/seed-demo-leads.mjs --remove

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Run with --env-file=.env.local (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const DOMAIN = '@demo-seed.example.com';
const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString();

const LEADS = [
  {
    name: 'Priya Malhotra',
    brand_name: 'Leaf & Lather',
    email: `priya.leaflather${DOMAIN}`,
    website: 'leafandlather.in',
    phone: '+91 98200 11223',
    services: ['UGC videos', 'UGC for paid ads'],
    budget: '₹50k to ₹2L',
    message:
      'We make handmade soaps and are launching a body-wash range in December. Looking for 8 to 10 UGC videos we can run as Meta ads. Mostly women 22 to 35, Hindi and English.',
    status: 'new',
    created_at: hoursAgo(3),
  },
  {
    name: 'Arjun Nair',
    brand_name: 'Trailmix Bikes',
    email: `arjun.trailmix${DOMAIN}`,
    website: 'trailmixbikes.com',
    phone: '+91 99860 44551',
    services: ['Creator partnerships', 'Product seeding'],
    budget: '₹2L to ₹5L',
    message:
      'Electric cycles, Bengaluru and Pune first. We want creators who actually commute to ride ours for a month and post about it. Can ship 15 units.',
    status: 'new',
    created_at: hoursAgo(20),
  },
  {
    name: 'Sana Qureshi',
    brand_name: 'Mithaas Co.',
    email: `sana.mithaas${DOMAIN}`,
    website: 'instagram.com/mithaas.co',
    phone: '',
    services: ['UGC videos'],
    budget: 'Under ₹50k',
    message: 'Small mithai brand doing Diwali gift boxes. Need 3 or 4 unboxing reels quickly, ideally this week.',
    status: 'new',
    created_at: hoursAgo(30),
  },
  {
    name: 'Rahul Bhatia',
    brand_name: 'Ledgerly',
    email: `rahul.ledgerly${DOMAIN}`,
    website: 'ledgerly.app',
    phone: '+91 98110 76540',
    services: ['UGC for paid ads', 'Something else'],
    budget: 'Not sure yet',
    message:
      'Expense tracking app for freelancers. Not sure what format works for fintech, would love to get on a call and hear what you have seen work.',
    status: 'new',
    created_at: hoursAgo(52),
  },
  {
    name: 'Meera Iyer',
    brand_name: 'Hearth Ceramics',
    email: `meera.hearth${DOMAIN}`,
    website: 'hearthceramics.in',
    phone: '+91 90030 22118',
    services: ['Product seeding', 'UGC videos'],
    budget: '₹50k to ₹2L',
    message: 'Handmade tableware. Interested in home and food creators styling our pieces. Spoke to Dhruv briefly at an event.',
    status: 'contacted',
    created_at: hoursAgo(96),
  },
  {
    name: 'Kunal Shah',
    brand_name: 'QuickPrint Hub',
    email: `kunal.quickprint${DOMAIN}`,
    website: 'quickprinthub.com',
    phone: '',
    services: ['Something else'],
    budget: 'Under ₹50k',
    message: 'Do you also do printing of flyers and banners?',
    status: 'closed',
    created_at: hoursAgo(170),
  },
];

if (process.argv.includes('--remove')) {
  const { error, count } = await db.from('leads').delete({ count: 'exact' }).like('email', `%${DOMAIN}`);
  if (error) throw error;
  console.log(`Removed ${count ?? 0} demo leads.`);
  process.exit(0);
}

const { data: existing, error: readError } = await db.from('leads').select('email').like('email', `%${DOMAIN}`);
if (readError) {
  console.error(readError.code === 'PGRST205' ? 'The leads table is missing: apply migration 0042 first.' : readError.message);
  process.exit(1);
}
const have = new Set(existing.map((l) => l.email));
const toAdd = LEADS.filter((l) => !have.has(l.email));
if (toAdd.length) {
  const { error } = await db.from('leads').insert(toAdd);
  if (error) throw error;
}
console.log(`Added ${toAdd.length} demo leads (${LEADS.length - toAdd.length} already there). Remove with --remove.`);
