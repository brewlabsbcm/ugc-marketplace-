import { build } from './apply.mjs';
const { db } = await build(process.argv[2], ()=>{});
const q = async (s) => (await db.query(s)).rows;
const tabs = await q(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='public' and relkind in ('r','v')`);
for (const role of ['anon','authenticated']) {
 for (const t of tabs) {
  const cols = await q(`select attname from pg_attribute where attrelid='public.${t.relname}'::regclass and attnum>0 and not attisdropped`);
  const r = {};
  for (const priv of ['SELECT','INSERT','UPDATE']) {
    const allowed = [];
    for (const c of cols) { const x = await q(`select has_column_privilege('${role}','public.${t.relname}','${c.attname}','${priv}') ok`); if (x[0].ok) allowed.push(c.attname); }
    r[priv] = allowed.length===cols.length ? 'ALL' : allowed.length===0 ? 'none' : allowed.length+'/'+cols.length+' cols (missing: '+cols.map(c=>c.attname).filter(c=>!allowed.includes(c)).join(',')+')';
  }
  console.log(role.padEnd(13), t.relname.padEnd(30), 'S:'+r.SELECT, '| I:'+r.INSERT, '| U:'+r.UPDATE);
 }
}
