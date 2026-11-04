#!/usr/bin/env node
// Makes a new authenticator-app secret for one admin. Set the printed
// secret as ADMIN_DHRUV_TOTP_SECRET / ADMIN_NUPUR_TOTP_SECRET (Vercel
// project settings and .env.local), and add it to an authenticator app
// (Google Authenticator, 1Password, Authy): "Enter a setup key", type
// "time based". From then on, that admin's sign-in asks for the 6-digit
// code too. Running it again makes a different secret; the old one stops
// working once the env var is replaced.
//
// Usage: node scripts/admin-totp-secret.mjs you@blackcoffee.media

import { randomBytes } from 'node:crypto';

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/admin-totp-secret.mjs you@blackcoffee.media');
  process.exit(1);
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let bits = '';
for (const byte of randomBytes(20)) bits += byte.toString(2).padStart(8, '0');
let secret = '';
for (let i = 0; i < bits.length; i += 5) secret += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];

const label = encodeURIComponent(`BCN admin:${email}`);
console.log(`Secret (setup key): ${secret}`);
console.log(`Or open this on the phone / turn it into a QR code:`);
console.log(`otpauth://totp/${label}?secret=${secret}&issuer=BCN%20admin&algorithm=SHA1&digits=6&period=30`);
