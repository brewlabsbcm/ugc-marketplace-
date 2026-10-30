#!/usr/bin/env node
// Demo applicants for the "Smart plug unboxing and setup" brief (from
// supabase/seed_demo_find_work.sql — run that first). Creates five demo
// creators, approved, each with an Instagram handle and follower count,
// sample work (the site's own UGC reels, so they play in admin's preview),
// and a pending Find work application on that brief.
//
// A creator needs a real auth user, which plain SQL can't create cleanly,
// so this goes through Supabase's admin API with the service role key.
// Their emails are creator.<name>@demo-seed.example.com: nothing is ever
// delivered there. Safe to run more than once.
//
// Usage:
//   node --env-file=.env.local scripts/seed-demo-applicants.mjs
//   node --env-file=.env.local scripts/seed-demo-applicants.mjs --remove
//
// Sample links point at http://localhost:3000/media/reels/… by default; set
// DEMO_MEDIA_BASE=https://your-site to point them at a deployed site.

import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Run with --env-file=.env.local (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const media = (file) => `${(process.env.DEMO_MEDIA_BASE ?? 'http://localhost:3000').replace(/\/$/, '')}/media/reels/${file}`;
const EMAIL_DOMAIN = '@demo-seed.example.com';
const BRIEF_TITLE = 'Smart plug unboxing and setup';

const CREATORS = [
  {
    slug: 'aanya',
    full_name: 'Aanya Kapoor',
    city: 'Mumbai',
    categories: ['tech_gadgets'],
    content_styles: ['unboxing', 'review'],
    languages: ['english', 'hindi'],
    shoot_setup: 'phone_lights',
    turnaround: '48h',
    rate_band: '10k_20k',
    bio: 'Smart home and gadget reviews from a one-bedroom Mumbai flat. Honest, quick, and always shot in real light.',
    socials: [
      { platform: 'instagram', handle: 'aanya.tech', follower_count: 48200 },
      { platform: 'youtube', handle: 'aanyatech', follower_count: 12600 },
    ],
    samples: ['ugc1.mp4', 'ugc2.mp4', 'video-2.mp4'],
    message: 'I review smart home gear every week. I can show the plug on my geyser and a lamp schedule, and walk through the app setup in under a minute.',
    daysAgo: 1,
  },
  {
    slug: 'rohan',
    full_name: 'Rohan Mehta',
    city: 'Bengaluru',
    categories: ['tech_gadgets', 'home_kitchen'],
    content_styles: ['explainer', 'tutorial'],
    languages: ['english', 'kannada'],
    shoot_setup: 'camera',
    turnaround: '3_5_days',
    rate_band: '20k_plus',
    bio: 'Long-form explainers on home tech. Clean desk setups, clear voiceover, captions on everything.',
    socials: [{ platform: 'instagram', handle: 'rohan.setsup', follower_count: 12800 }],
    samples: ['video-3.mp4', 'ugc3.mp4'],
    message: 'Long-form is my thing. I would do a full setup walkthrough on camera with a real use case: switching off the AC from office.',
    daysAgo: 2,
  },
  {
    slug: 'ishita',
    full_name: 'Ishita Rao',
    city: 'Pune',
    categories: ['home_kitchen'],
    content_styles: ['lifestyle', 'unboxing'],
    languages: ['english', 'marathi', 'hindi'],
    shoot_setup: 'phone',
    turnaround: '48h',
    rate_band: '10k_20k',
    bio: 'Cosy home content: small upgrades that make a rented flat feel like yours.',
    socials: [{ platform: 'instagram', handle: 'ishita.athome', follower_count: 86000 }],
    samples: ['img-6409.mp4', 'ugc2.mp4'],
    message: 'My audience is mostly renters, so a plug-in smart device that needs no wiring is exactly what they ask me about.',
    daysAgo: 2,
  },
  {
    slug: 'kabir',
    full_name: 'Kabir Singh',
    city: 'Delhi',
    categories: ['tech_gadgets'],
    content_styles: ['unboxing'],
    languages: ['hindi', 'english'],
    shoot_setup: 'phone',
    turnaround: '48h',
    rate_band: 'under_10k',
    bio: 'Unboxings in Hindi, straight to the point.',
    socials: [{ platform: 'instagram', handle: 'kabirunboxes', follower_count: 5400 }],
    samples: ['ugc3.mp4'],
    message: 'Can shoot this weekend. Hindi voiceover, first look and setup in one take.',
    daysAgo: 3,
  },
  {
    slug: 'neha',
    full_name: 'Neha Joshi',
    city: 'Jaipur',
    categories: ['home_kitchen', 'tech_gadgets'],
    content_styles: ['review', 'lifestyle'],
    languages: ['hindi', 'english'],
    shoot_setup: 'phone_lights',
    turnaround: '3_5_days',
    rate_band: '10k_20k',
    bio: 'Everyday home tech for families: what actually saves time in a busy house.',
    socials: [{ platform: 'instagram', handle: 'nehajoshi.home', follower_count: 23500 }],
    samples: [],
    message: 'I have not posted a smart plug before but my audience loves home automation tips. Happy to share past reels on request.',
    daysAgo: 4,
  },
];

const emailFor = (slug) => `creator.${slug}${EMAIL_DOMAIN}`;

async function findAuthUser(email) {
  // Few users in a dev project; page through until found.
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((u) => u.email === email);
    if (user) return user;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function remove() {
  for (const c of CREATORS) {
    const user = await findAuthUser(emailFor(c.slug));
    if (!user) continue;
    // Deleting the auth user cascades to the creator row and everything
    // under it (applications, socials, samples, categories).
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;
    console.log(`Removed ${c.full_name}`);
  }
  console.log('Done.');
}

async function seed() {
  const { data: brief, error: briefError } = await db
    .from('briefs')
    .select('id, brands!inner(contact_email)')
    .eq('title', BRIEF_TITLE)
    .like('brands.contact_email', `%${EMAIL_DOMAIN}`)
    .maybeSingle();
  if (briefError) throw briefError;
  if (!brief) {
    console.error(`No "${BRIEF_TITLE}" demo brief. Run supabase/seed_demo_find_work.sql first.`);
    process.exit(1);
  }

  const { data: categories, error: catError } = await db.from('categories').select('id, slug');
  if (catError) throw catError;
  const categoryId = new Map(categories.map((c) => [c.slug, c.id]));

  for (const c of CREATORS) {
    const email = emailFor(c.slug);
    let { data: creator } = await db.from('creators').select('id').eq('email', email).maybeSingle();

    if (!creator) {
      const user =
        (await findAuthUser(email)) ??
        (
          await db.auth.admin.createUser({
            email,
            password: randomBytes(24).toString('base64url'),
            email_confirm: true,
          })
        ).data.user;
      if (!user) throw new Error(`Could not create the auth user for ${c.full_name}`);

      const ids = c.categories.map((slug) => categoryId.get(slug)).filter(Boolean);
      const { data: inserted, error } = await db
        .from('creators')
        .insert({
          auth_user_id: user.id,
          full_name: c.full_name,
          city: c.city,
          phone: '+91 9000000000',
          email,
          category_id: ids[0] ?? null,
          content_styles: c.content_styles,
          languages: c.languages,
          shoot_setup: c.shoot_setup,
          turnaround: c.turnaround,
          rate_band: c.rate_band,
          bio: c.bio,
          status: 'approved',
          password_set_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (error) throw error;
      creator = inserted;

      const steps = [
        ids.length && db.from('creator_categories').insert(ids.map((category_id) => ({ creator_id: creator.id, category_id }))),
        db.from('creator_social_profiles').insert(
          c.socials.map((s, i) => ({ creator_id: creator.id, ...s, is_primary: i === 0 }))
        ),
        // One at a time: a trigger caps sample links at three per creator.
        ...c.samples.map((file) => db.from('creator_sample_links').insert({ creator_id: creator.id, url: media(file) })),
      ].filter(Boolean);
      for (const step of steps) {
        const { error: stepError } = await step;
        if (stepError) throw stepError;
      }
      console.log(`Created ${c.full_name}`);
    } else {
      console.log(`${c.full_name} already exists`);
    }

    const { error: appError } = await db.from('brief_applications').upsert(
      {
        brief_id: brief.id,
        creator_id: creator.id,
        message: c.message,
        status: 'pending',
        applied_at: new Date(Date.now() - c.daysAgo * 86_400_000).toISOString(),
      },
      { onConflict: 'brief_id,creator_id', ignoreDuplicates: true }
    );
    if (appError) throw appError;
  }

  console.log(`\nDone: ${CREATORS.length} applicants on "${BRIEF_TITLE}". Remove with --remove.`);
}

await (process.argv.includes('--remove') ? remove() : seed());
