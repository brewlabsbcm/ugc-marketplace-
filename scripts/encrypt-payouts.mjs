#!/usr/bin/env node
// Encrypts bank account and PAN numbers saved before encryption was turned
// on (audit L-5, lib/payoutCrypto.ts). Run once, after migration 0052 is
// applied and PAYOUT_ENCRYPTION_KEY is set, with the same key Vercel uses:
//
//   node --env-file=.env.local scripts/encrypt-payouts.mjs
//
// Safe to run again: values already encrypted are left alone. Prints only
// counts, never the numbers.

import { createCipheriv, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const key = Buffer.from(process.env.PAYOUT_ENCRYPTION_KEY?.trim() ?? '', 'base64');
if (!url || !serviceKey) {
  console.error('Run with --env-file=.env.local (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}
if (key.length !== 32) {
  console.error('Set PAYOUT_ENCRYPTION_KEY first (32 bytes, base64: openssl rand -base64 32), the same value as in Vercel.');
  process.exit(1);
}

const PREFIX = 'enc:v1:';
const encrypt = (value) => {
  if (value.startsWith(PREFIX)) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
};

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const { data, error } = await db.from('creator_payout_details').select('id, account_number, pan_number');
if (error) {
  console.error('Could not read payout details:', error.message);
  process.exit(1);
}

let done = 0;
for (const row of data) {
  if (row.account_number.startsWith(PREFIX) && row.pan_number.startsWith(PREFIX)) continue;
  const { error: updateError } = await db
    .from('creator_payout_details')
    .update({ account_number: encrypt(row.account_number), pan_number: encrypt(row.pan_number) })
    .eq('id', row.id);
  if (updateError) {
    console.error('Could not encrypt a row:', updateError.message);
    process.exit(1);
  }
  done++;
}
console.log(`Encrypted ${done} of ${data.length} saved bank details.`);
