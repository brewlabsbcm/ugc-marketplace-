#!/usr/bin/env node
// Refuses a commit (or fails the GitHub check) when it contains something
// that looks like a key, password hash or env file. Free stand-in for
// GitHub's paid secret scanning.
//
// Runs by itself:
//   - before every commit, on what's being committed (.githooks/pre-commit,
//     switched on by `npm install` through the "prepare" script);
//   - on GitHub for every push and pull request, on every file
//     (.github/workflows/secret-scan.yml).
//
// By hand: node scripts/check-secrets.mjs           (what's staged)
//          node scripts/check-secrets.mjs --all     (every tracked file)
//
// A false alarm: put `secret-scan:allow` on that line. Prints where a match
// is, never the match itself.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RULES = [
  ['Supabase or other JWT key', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{20,}/],
  ['Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/],
  ['Slack webhook URL', /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Admin password hash', /\b[0-9a-f]{32}:[0-9a-f]{128}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Upstash token', /\bA[A-Za-z0-9]{3}AAIncDE[A-Za-z0-9]{20,}/],
  // NAME=value for anything secret-sounding, with a real value (not
  // empty, not a <placeholder>).
  [
    'Secret value in an env-style line',
    /\b[A-Z0-9_]*(SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|SERVICE_ROLE_KEY|PRIVATE_KEY|ENCRYPTION_KEY|WEBHOOK_URL|_HASH)\s*=\s*["']?(?![<"'\s]|\$\{|process\.env)[^\s"'#]{12,}/,
  ],
];

// Env files: never committed (the example file is fine).
const BLOCKED_FILE = /(^|\/)\.env($|\.(?!example$)[^/]+$)/;
// Not text, or not ours.
const SKIP_FILE = /(^|\/)(node_modules|\.next)\/|package-lock\.json$|\.(png|jpe?g|gif|webp|avif|ico|mp4|mov|webm|woff2?|ttf|otf|pdf|zip)$/i;

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

const all = process.argv.includes('--all');
// -z: names with spaces or accents come through as they are.
const files = (all ? git('ls-files', '-z', '--cached', '--others', '--exclude-standard') : git('diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'))
  .split('\0')
  .filter(Boolean);

const problems = [];
for (const file of files) {
  if (file === 'scripts/check-secrets.mjs') continue;
  if (BLOCKED_FILE.test(file)) {
    problems.push(`${file}: env files hold real keys and must never be committed`);
    continue;
  }
  if (SKIP_FILE.test(file)) continue;
  let text;
  try {
    // --all: the files as they are (on GitHub, the pushed commit); before a
    // commit: exactly what's staged.
    text = all ? readFileSync(file, 'utf8') : git('show', `:${file}`);
  } catch {
    continue;
  }
  if (text.includes('\u0000')) continue; // binary
  text.split('\n').forEach((line, i) => {
    if (line.includes('secret-scan:allow')) return;
    for (const [name, pattern] of RULES) {
      if (pattern.test(line)) problems.push(`${file}:${i + 1}: looks like a ${name}`);
    }
  });
}

if (problems.length) {
  console.error('\n✋ Secret check: this looks like it contains a key or password.\n');
  for (const p of problems) console.error(`   ${p}`);
  console.error(
    '\nMove the value to .env.local (and Vercel), and use process.env in the code.' +
      '\nIf a key was already pushed, rotate it: removing it from the code is not enough.' +
      '\nFalse alarm? Add the comment secret-scan:allow on that line.\n'
  );
  process.exit(1);
}
if (all) console.log(`Secret check: ${files.length} files, nothing found.`);
