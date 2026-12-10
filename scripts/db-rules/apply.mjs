import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs'; import path from 'path';
export async function build(migDir, log = console.log) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(fs.readFileSync(new URL('./shim.sql', import.meta.url), 'utf8'));
  const files = fs.readdirSync(migDir).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort();
  const results = [];
  for (const f of files) {
    const sql = fs.readFileSync(path.join(migDir, f), 'utf8');
    try { await db.exec(sql); results.push([f, 'OK', '']); }
    catch (e) { results.push([f, 'FAIL', e.message]); log('FAIL ' + f + ': ' + e.message); }
  }
  return { db, results };
}
if (process.argv[1].endsWith('apply.mjs')) {
  const { results } = await build(process.argv[2]);
  for (const r of results) console.log(r.join(' | '));
}
