#!/usr/bin/env node
/**
 * Moves the database from the old Supabase project (Tokyo) to the new one
 * (Mumbai), the way Supabase documents it: dump with the Supabase CLI,
 * restore with psql, copy the stored files, then compare the two.
 *
 *   node scripts/db-move.mjs check     tools, both connections, the new project is empty
 *   node scripts/db-move.mjs dump      old project -> scripts/db-move/out/*.sql
 *   node scripts/db-move.mjs restore   the dump -> new project (refuses if it isn't empty)
 *   node scripts/db-move.mjs migrate   database updates 0053 to 0056 + the nightly clean-up job
 *   node scripts/db-move.mjs storage   files (agreements, brief references) old -> new; safe to re-run
 *   node scripts/db-move.mjs compare   row counts, sign-in accounts, files, and anything
 *                                      written to the old project after the dump
 *
 * Settings come from scripts/db-move/db-move.env (copy db-move.env.example;
 * it's gitignored). Every step only reads from the old project; nothing is
 * written there. Full steps: docs/GO_LIVE.md.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'scripts', 'db-move');
const OUT = path.join(DIR, 'out');
const ENV_FILE = path.join(DIR, 'db-move.env');
const NEW_MIGRATIONS = ['0053_platform_overhaul.sql', '0054_indexes.sql', '0055_creator_instagram.sql', '0056_rls_auth_uid_once.sql'];

const step = process.argv[2];
const log = (...a) => console.log(...a);
const fail = (msg) => {
  console.error(`\n  Stopped: ${msg}\n`);
  process.exit(1);
};

// ---- settings ---------------------------------------------------------------

function loadEnv() {
  if (!existsSync(ENV_FILE)) fail(`no settings file. Copy scripts/db-move/db-move.env.example to scripts/db-move/db-move.env and fill it in.`);
  const env = {};
  for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  const need = ['OLD_DB_URL', 'NEW_DB_URL', 'OLD_SUPABASE_URL', 'OLD_SERVICE_KEY', 'NEW_SUPABASE_URL', 'NEW_SERVICE_KEY'];
  const missing = need.filter((k) => !env[k]);
  if (missing.length) fail(`fill in ${missing.join(', ')} in scripts/db-move/db-move.env`);
  for (const k of ['OLD_DB_URL', 'NEW_DB_URL']) {
    if (env[k].includes('[YOUR-PASSWORD]')) fail(`${k} still has [YOUR-PASSWORD] in it. Put the database password in its place.`);
    try {
      const u = new URL(env[k]);
      if (!u.password) throw new Error();
    } catch {
      fail(`${k} isn't a connection string with a password. If the password has symbols like @ # / ?, reset it to letters and numbers only (see docs/GO_LIVE.md).`);
    }
  }
  if (env.OLD_DB_URL === env.NEW_DB_URL) fail('OLD_DB_URL and NEW_DB_URL are the same database.');
  return env;
}

// ---- tools ------------------------------------------------------------------

function findPsql() {
  const onPath = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['psql'], { encoding: 'utf8' });
  if (onPath.status === 0) return onPath.stdout.split(/\r?\n/)[0].trim();
  if (process.platform === 'win32') {
    const base = 'C:\\Program Files\\PostgreSQL';
    if (existsSync(base)) {
      const versions = readdirSync(base).filter((v) => /^\d+$/.test(v)).sort((a, b) => Number(b) - Number(a));
      for (const v of versions) {
        const p = path.join(base, v, 'bin', 'psql.exe');
        if (existsSync(p)) return p;
      }
    }
  }
  return null;
}

function findSupabase() {
  for (const name of process.platform === 'win32' ? ['supabase.exe', 'supabase'] : ['supabase']) {
    const local = path.join(ROOT, 'node_modules', 'supabase', 'bin', name);
    if (existsSync(local)) return local;
  }
  const onPath = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['supabase'], { encoding: 'utf8' });
  if (onPath.status === 0) return onPath.stdout.split(/\r?\n/)[0].trim();
  return null;
}

/** Runs a program (never through a shell, so passwords in arguments stay intact). */
function run(cmd, args, { capture = false } = {}) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit', maxBuffer: 1024 * 1024 * 512 });
  if (res.error) fail(`couldn't start ${path.basename(cmd)}: ${res.error.message}`);
  return res;
}

function psqlValue(psql, url, sql) {
  const res = run(psql, ['--no-psqlrc', '-tA', '-v', 'ON_ERROR_STOP=1', '--dbname', url, '-c', sql], { capture: true });
  if (res.status !== 0) throw new Error(res.stderr.trim() || 'psql failed');
  return res.stdout.trim();
}

const redact = (url) => url.replace(/:\/\/([^:]+):[^@]+@/, '://$1:****@');

// ---- Supabase API (storage, sign-in accounts) -------------------------------

async function api(base, key, pathname, init = {}) {
  const res = await fetch(`${base.replace(/\/+$/, '')}${pathname}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...(init.headers ?? {}) },
  });
  return res;
}

async function listBuckets(base, key) {
  const res = await api(base, key, '/storage/v1/bucket');
  if (!res.ok) throw new Error(`storage: ${res.status} ${await res.text()}`);
  return res.json();
}

async function listAll(base, key, bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await api(base, key, `/storage/v1/object/list/${bucket}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!res.ok) throw new Error(`list ${bucket}/${prefix}: ${res.status} ${await res.text()}`);
    const page = await res.json();
    for (const item of page) {
      const full = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) files.push(...(await listAll(base, key, bucket, full)));
      else files.push({ path: full, size: item.metadata?.size ?? null, mimetype: item.metadata?.mimetype ?? 'application/octet-stream', cacheControl: item.metadata?.cacheControl ?? null });
    }
    if (page.length < 1000) break;
  }
  return files;
}

// ---- steps ------------------------------------------------------------------

async function check() {
  const env = loadEnv();
  let ok = true;
  const bad = (m) => {
    ok = false;
    log(`  [problem] ${m}`);
  };
  const good = (m) => log(`  [ok] ${m}`);

  log('\nTools');
  const supabase = findSupabase();
  if (!supabase) bad('Supabase CLI not found. Run: npm install --no-save supabase@3.1.0');
  else good(`Supabase CLI: ${run(supabase, ['--version'], { capture: true }).stdout.trim()}`);
  const docker = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { encoding: 'utf8' });
  if (docker.status !== 0) bad('Docker isn’t running. Open Docker Desktop and wait until it says "Engine running".');
  else good(`Docker engine ${docker.stdout.trim()}`);
  const psql = findPsql();
  if (!psql) bad('psql not found. Install PostgreSQL 17 (see docs/GO_LIVE.md, step B1).');
  else good(`psql: ${run(psql, ['--version'], { capture: true }).stdout.trim()}`);

  if (psql) {
    log('\nDatabases');
    for (const [label, url] of [['old', env.OLD_DB_URL], ['new', env.NEW_DB_URL]]) {
      try {
        const version = psqlValue(psql, url, 'show server_version');
        const tables = Number(psqlValue(psql, url, "select count(*) from information_schema.tables where table_schema = 'public'"));
        good(`${label}: connected (${redact(url)}), Postgres ${version}, ${tables} tables`);
        if (label === 'old' && tables === 0) bad('the old project has no tables. Is OLD_DB_URL the live project?');
        if (label === 'new' && tables > 0) bad('the new project already has tables. Restore needs an empty, new project.');
        if (label === 'new') {
          const enabled = (u) => new Set(psqlValue(psql, u, "select coalesce(string_agg(extname, ','), '') from pg_extension").split(',').filter(Boolean));
          const missingExt = [...enabled(env.OLD_DB_URL)].filter((e) => !enabled(url).has(e));
          if (missingExt.length) bad(`switch on these extensions in the new project first (Database, Extensions): ${missingExt.join(', ')}`);
          else good('new: has every extension the old project uses');
          const cron = psqlValue(psql, url, "select count(*) from pg_extension where extname = 'pg_cron'");
          if (cron === '0') bad('pg_cron isn’t switched on in the new project (Database, Extensions, pg_cron). The nightly log clean-up needs it.');
          else good('new: pg_cron is on');
        }
      } catch (e) {
        bad(`${label}: can't connect. ${e.message.split('\n')[0]}`);
      }
    }
  }

  log('\nSupabase keys');
  for (const [label, base, key] of [['old', env.OLD_SUPABASE_URL, env.OLD_SERVICE_KEY], ['new', env.NEW_SUPABASE_URL, env.NEW_SERVICE_KEY]]) {
    try {
      const buckets = await listBuckets(base, key);
      good(`${label}: key works, ${buckets.length} storage bucket(s)${buckets.length ? `: ${buckets.map((b) => b.id).join(', ')}` : ''}`);
    } catch (e) {
      bad(`${label}: ${e.message}. Use the project URL (https://<ref>.supabase.co) and the secret / service_role key.`);
    }
  }
  log(ok ? '\nAll set. Next: node scripts/db-move.mjs dump\n' : '\nFix the problems above, then run check again.\n');
  if (!ok) process.exit(1);
}

function dump() {
  const env = loadEnv();
  const supabase = findSupabase() ?? fail('Supabase CLI not found. Run: npm install --no-save supabase@3.1.0');
  mkdirSync(OUT, { recursive: true });
  const startedAt = new Date().toISOString();
  const file = (n) => path.join(OUT, n);
  const steps = [
    ['roles', ['db', 'dump', `--remote=${env.OLD_DB_URL}`, '-f', file('roles.sql'), '--role-only']],
    ['schema', ['db', 'dump', `--remote=${env.OLD_DB_URL}`, '-f', file('schema.sql')]],
    ['data', ['db', 'dump', `--remote=${env.OLD_DB_URL}`, '-f', file('data.sql'), '--use-copy', '--data-only', '-x', 'storage.buckets_vectors', '-x', 'storage.vector_indexes']],
  ];
  for (const [name, args] of steps) {
    log(`\nDumping ${name} from the old project...`);
    const res = run(supabase, args);
    if (res.status !== 0) fail(`the ${name} dump failed (above). Is Docker running?`);
  }
  // Supabase's own troubleshooting fixes, applied up front: objects owned by
  // supabase_admin and the CLI's login role can't be recreated as-is.
  const fixes = [
    ['schema.sql', /^(\s*ALTER .* OWNER TO "supabase_admin";)$/gm],
    ['roles.sql', /^(\s*GRANT "postgres" TO "cli_login_postgres".*)$/gm],
  ];
  for (const [name, pattern] of fixes) {
    const p = file(name);
    const text = readFileSync(p, 'utf8');
    const count = (text.match(pattern) ?? []).length;
    if (count) {
      writeFileSync(p, text.replace(pattern, '-- (db-move) $1'));
      log(`  ${name}: commented out ${count} line(s) Supabase's guide says to skip`);
    }
  }
  writeFileSync(file('dumped-at.txt'), startedAt);
  for (const n of ['roles.sql', 'schema.sql', 'data.sql']) log(`  ${n}: ${(statSync(file(n)).size / 1024).toFixed(0)} KB`);
  log(`\nDump done (started ${startedAt}). These files hold real personal data: keep them on this machine and delete scripts/db-move/out when the move is finished.\nNext: node scripts/db-move.mjs restore\n`);
}

function restore() {
  const env = loadEnv();
  const psql = findPsql() ?? fail('psql not found (docs/GO_LIVE.md, step B1).');
  for (const n of ['roles.sql', 'schema.sql', 'data.sql']) if (!existsSync(path.join(OUT, n))) fail(`scripts/db-move/out/${n} is missing. Run dump first.`);
  const tables = Number(psqlValue(psql, env.NEW_DB_URL, "select count(*) from information_schema.tables where table_schema = 'public'"));
  if (tables > 0) fail(`the new project already has ${tables} tables. Restore only into a brand-new, empty project.`);
  log(`\nRestoring into ${redact(env.NEW_DB_URL)} (one transaction: all or nothing)...`);
  const res = run(psql, [
    '--no-psqlrc',
    '--single-transaction',
    '--variable', 'ON_ERROR_STOP=1',
    '--file', path.join(OUT, 'roles.sql'),
    '--file', path.join(OUT, 'schema.sql'),
    '--command', 'SET session_replication_role = replica',
    '--file', path.join(OUT, 'data.sql'),
    '--dbname', env.NEW_DB_URL,
  ]);
  if (res.status !== 0) fail('the restore failed and nothing was changed in the new project. Copy the error above to Claude.');
  log('\nRestore done. Next: node scripts/db-move.mjs migrate\n');
}

function migrate() {
  const env = loadEnv();
  const psql = findPsql() ?? fail('psql not found (docs/GO_LIVE.md, step B1).');
  const target = env.NEW_DB_URL;
  for (const name of NEW_MIGRATIONS) {
    log(`\nRunning ${name}...`);
    const res = run(psql, ['--no-psqlrc', '--single-transaction', '-v', 'ON_ERROR_STOP=1', '--dbname', target, '-f', path.join(ROOT, 'supabase', 'migrations', name)]);
    if (res.status !== 0) fail(`${name} failed (nothing from it was applied). Copy the error above to Claude.`);
  }
  // The nightly clean-up from 0052, in case the job list didn't come across.
  const hasCron = psqlValue(psql, target, "select count(*) from pg_extension where extname = 'pg_cron'") !== '0';
  if (!hasCron) {
    log('\n  pg_cron is off in the new project: switch it on (Database, Extensions), then run migrate again.');
  } else {
    const job = psqlValue(psql, target, "select count(*) from cron.job where jobname = 'purge-old-logs'");
    if (job === '0') {
      psqlValue(psql, target, "select cron.schedule('purge-old-logs', '30 21 * * *', 'select public.purge_old_logs()')");
      log('  Scheduled the nightly log clean-up (purge-old-logs).');
    } else log('  Nightly log clean-up already scheduled.');
  }
  const left = psqlValue(
    psql,
    target,
    "select count(*) from pg_policies where schemaname = 'public' and (qual ~ '(?<!SELECT )auth\\.uid\\(\\)' or with_check ~ '(?<!SELECT )auth\\.uid\\(\\)')"
  );
  log(left === '0' ? '  Check: every access rule now checks the user once per query.' : `  Check: ${left} access rule(s) still unwrapped. Tell Claude.`);
  log('\nDatabase updates done. Next: node scripts/db-move.mjs storage\n');
}

async function storage() {
  const env = loadEnv();
  const oldBuckets = await listBuckets(env.OLD_SUPABASE_URL, env.OLD_SERVICE_KEY);
  const newBuckets = new Map((await listBuckets(env.NEW_SUPABASE_URL, env.NEW_SERVICE_KEY)).map((b) => [b.id, b]));
  let copied = 0;
  const failed = [];

  for (const bucket of oldBuckets) {
    const settings = { public: bucket.public, file_size_limit: bucket.file_size_limit, allowed_mime_types: bucket.allowed_mime_types };
    const exists = newBuckets.has(bucket.id);
    const res = await api(env.NEW_SUPABASE_URL, env.NEW_SERVICE_KEY, exists ? `/storage/v1/bucket/${bucket.id}` : '/storage/v1/bucket', {
      method: exists ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(exists ? settings : { id: bucket.id, name: bucket.name, ...settings }),
    });
    if (!res.ok) fail(`couldn't set up bucket ${bucket.id} in the new project: ${res.status} ${await res.text()}`);
    log(`\nBucket ${bucket.id} (${bucket.public ? 'public' : 'private'})`);

    // Every file is copied, every time: after the restore the new project
    // already lists them (the list lives in the database) though the files
    // themselves aren't there yet, so "already there" can't be trusted.
    const files = await listAll(env.OLD_SUPABASE_URL, env.OLD_SERVICE_KEY, bucket.id);
    log(`  ${files.length} file(s) to copy`);
    const queue = [...files];
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const encoded = f.path.split('/').map(encodeURIComponent).join('/');
        try {
          const down = await api(env.OLD_SUPABASE_URL, env.OLD_SERVICE_KEY, `/storage/v1/object/${bucket.id}/${encoded}`);
          if (!down.ok) throw new Error(`download ${down.status}`);
          const body = Buffer.from(await down.arrayBuffer());
          const up = await api(env.NEW_SUPABASE_URL, env.NEW_SERVICE_KEY, `/storage/v1/object/${bucket.id}/${encoded}`, {
            method: 'POST',
            headers: { 'content-type': f.mimetype, 'x-upsert': 'true', ...(f.cacheControl ? { 'cache-control': f.cacheControl } : {}) },
            body,
          });
          if (!up.ok) throw new Error(`upload ${up.status} ${await up.text()}`);
          copied += 1;
          if (copied % 25 === 0) log(`  ${copied} copied...`);
        } catch (e) {
          failed.push(`${bucket.id}/${f.path}: ${e.message}`);
        }
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
  }
  log(`\nFiles: ${copied} copied, ${failed.length} failed.`);
  if (failed.length) {
    for (const f of failed.slice(0, 20)) log(`  ${f}`);
    fail('some files didn’t copy. Run storage again (it copies everything again, which is safe).');
  }
  log('Next: node scripts/db-move.mjs compare\n');
}

async function compare() {
  const env = loadEnv();
  const psql = findPsql() ?? fail('psql not found (docs/GO_LIVE.md, step B1).');
  const dumpedAt = existsSync(path.join(OUT, 'dumped-at.txt')) ? readFileSync(path.join(OUT, 'dumped-at.txt'), 'utf8').trim() : null;
  const tables = psqlValue(psql, env.OLD_DB_URL, "select string_agg(tablename, ',' order by tablename) from pg_tables where schemaname = 'public'").split(',');
  const countSql = tables.map((t) => `select '${t}' as t, count(*) as c from public."${t}"`).join(' union all ');
  const counts = (url) =>
    new Map(
      psqlValue(psql, url, `select string_agg(t || '=' || c, ',') from (${countSql}) x`)
        .split(',')
        .map((pair) => pair.split('='))
        .map(([t, c]) => [t, Number(c)])
    );
  const oldCounts = counts(env.OLD_DB_URL);
  let newCounts;
  try {
    newCounts = counts(env.NEW_DB_URL);
  } catch (e) {
    fail(`a table is missing in the new project: ${e.message.split('\n')[0]}`);
  }

  let differences = 0;
  log('\nTable                              old      new');
  for (const t of tables) {
    const o = oldCounts.get(t);
    const n = newCounts.get(t);
    const mark = o === n ? '' : '   <-- differs';
    if (mark) differences += 1;
    log(`${t.padEnd(32)} ${String(o).padStart(6)}   ${String(n).padStart(6)}${mark}`);
  }

  const extra = [
    ['sign-in accounts (auth.users)', 'select count(*) from auth.users'],
    ['stored files (storage.objects)', 'select count(*) from storage.objects'],
    ['storage buckets', 'select count(*) from storage.buckets'],
  ];
  log('');
  for (const [label, sql] of extra) {
    const o = psqlValue(psql, env.OLD_DB_URL, sql);
    const n = psqlValue(psql, env.NEW_DB_URL, sql);
    if (o !== n) differences += 1;
    log(`${label.padEnd(32)} ${o.padStart(6)}   ${n.padStart(6)}${o === n ? '' : '   <-- differs'}`);
  }

  if (dumpedAt) {
    // Anything written to the old project after the dump started would be lost.
    const cols = psqlValue(
      psql,
      env.OLD_DB_URL,
      "select string_agg(table_name || '.' || column_name, ',') from information_schema.columns where table_schema = 'public' and column_name in ('created_at', 'updated_at') and data_type like 'timestamp%'"
    );
    const late = [];
    for (const tc of cols ? cols.split(',') : []) {
      const [t, c] = tc.split('.');
      const n = Number(psqlValue(psql, env.OLD_DB_URL, `select count(*) from public."${t}" where "${c}" > '${dumpedAt}'`));
      if (n > 0) late.push(`${t} (${n} by ${c})`);
    }
    const lateAuth = Number(psqlValue(psql, env.OLD_DB_URL, `select count(*) from auth.users where created_at > '${dumpedAt}' or updated_at > '${dumpedAt}'`));
    if (lateAuth) late.push(`auth.users (${lateAuth})`);
    log(
      late.length
        ? `\nWritten to the OLD project after the dump (${dumpedAt}): ${late.join(', ')}.\nThose changes are not in the new project. Tell Claude before switching the domain.`
        : `\nNothing was written to the old project after the dump (${dumpedAt}).`
    );
  }

  log(differences ? `\n${differences} difference(s). Rows added to the old project after the dump explain some; anything else, tell Claude.\n` : '\nEverything matches.\n');
}

const STEPS = { check, dump, restore, migrate, storage, compare };
if (!STEPS[step]) {
  log('Usage: node scripts/db-move.mjs check | dump | restore | migrate | storage | compare\nFull steps: docs/GO_LIVE.md');
  process.exit(step ? 1 : 0);
}
await STEPS[step]();
