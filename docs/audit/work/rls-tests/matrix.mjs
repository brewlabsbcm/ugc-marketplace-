import { setup, run, famCount, F, ACTORS } from './lib.mjs';
import { INSERTS } from './templates.mjs';
import fs from 'fs';
const migDir = process.argv[2];
const { db, results } = await setup(migDir, ()=>{});
const q = async (s) => (await db.query(s)).rows;
const tables = (await q(`select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v') order by 1`));
const colsOf = {};
for (const t of tables) colsOf[t.relname] = (await q(`select attname from pg_attribute where attrelid='public.${t.relname}'::regclass and attnum>0 and not attisdropped order by attnum`)).map(r=>r.attname);
const privCache = {};
async function cols(roleName, table, priv) {
  const k = roleName+'|'+table+'|'+priv;
  if (privCache[k]) return privCache[k];
  const out = [];
  for (const c of colsOf[table]) { const r = await q(`select has_column_privilege('${roleName}','public.${table}','${c}','${priv}') ok`); if (r[0].ok) out.push(c); }
  return privCache[k] = out;
}
const ret = (cl) => cl.length ? `concat_ws('|', ${cl.map(c=>`"${c}"::text`).join(', ')}) as r` : `1 as r`;
const out = { fixtures: {}, tables: tables.map(t=>t.relname), cells: {} };
// fixture counts
for (const t of tables) { const rows = await q(`select concat_ws('|', ${colsOf[t.relname].map(c=>`"${c}"::text`).join(', ')}) as r from public.${t.relname}`); out.fixtures[t.relname] = famCount(rows); out.fixtures[t.relname].total = rows.length; }
const kindOf = (a) => ACTORS[a].kind;
let n = 0;
for (const mode of ['full', 'rls']) {
  for (const t of tables) {
    const T = t.relname;
    for (const ak of Object.keys(ACTORS)) {
      const role = ACTORS[ak].role;
      const cell = (out.cells[`${T}|${ak}|${mode}`] = {});
      const selCols = ak === 'service' ? colsOf[T] : await cols(role, T, 'SELECT');
      // SELECT
      if (mode === 'full') {
        if (selCols.length === 0) cell.select = { err: 'GRANT' };
        else { const r = await run(db, ak, `select ${ret(selCols)} from public.${T}`); cell.select = r.ok ? famCount(r.rows.map(x=>({r:x.r}))) : { err: r.cls, msg: r.err }; }
      }
      // INSERT
      if (t.relkind === 'r') {
        const fams = ACTORS[ak].fam === 'A' ? ['A','B'] : ACTORS[ak].fam === 'B' ? ['B','A'] : ['A'];
        cell.insert = {};
        for (const [i, f] of fams.entries()) {
          const tpl = INSERTS[T](F(f));
          const r = await run(db, ak, tpl.sql, { mode, pre: tpl.pre || '' });
          cell.insert[i === 0 ? 'own' : 'cross'] = r.ok ? { ok: true } : { err: r.cls, msg: r.err };
        }
      }
      // UPDATE & DELETE
      if (t.relkind === 'r') {
        const upCols = ak === 'service' ? colsOf[T] : await cols(role, T, 'UPDATE');
        if (upCols.length === 0) cell.update = { err: 'GRANT' };
        else {
          const c = upCols[0];
          const r = await run(db, ak, selCols.length ? `update public.${T} set "${c}" = "${c}" returning ${ret(selCols)}` : `update public.${T} set "${c}" = "${c}"`, { mode });
          cell.update = r.ok ? (selCols.length ? famCount(r.rows.map(x=>({r:x.r}))) : { n: r.affected }) : { err: r.cls, msg: r.err };
        }
        const r2 = await run(db, ak, selCols.length ? `delete from public.${T} returning ${ret(selCols)}` : `delete from public.${T}`, { mode });
        cell.delete = r2.ok ? (selCols.length ? famCount(r2.rows.map(x=>({r:x.r}))) : { n: r2.affected }) : { err: r2.cls, msg: r2.err };
      }
      n++;
    }
  }
  console.error('mode done', mode, n);
}
fs.writeFileSync('matrix.json', JSON.stringify(out, null, 1));
