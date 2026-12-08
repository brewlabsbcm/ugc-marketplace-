import { build } from './apply.mjs';
import fs from 'fs';
const { db } = await build(process.argv[2], ()=>{});
const snap = async () => JSON.stringify([
 (await db.query(`select tablename, policyname, cmd, qual, with_check from pg_policies where schemaname='public' order by 1,2`)).rows,
 (await db.query(`select p.proname, md5(pg_get_functiondef(p.oid)) m from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname !~ '^(pgp_|armor|crypt|decrypt|encrypt|digest|gen_|hmac|dearmor|fips)' order by 1`)).rows]);
const before = await snap();
let err = null;
try { await db.exec(fs.readFileSync(process.argv[3], 'utf8')); } catch (e) { err = e.message; }
const after = await snap();
console.log('error:', err, '| changed after go-live file on top of 0063:', before !== after);
if (before !== after) { const b = JSON.parse(before), a = JSON.parse(after); 
 const pk = x=>x.tablename+'.'+x.policyname; const bm=new Map(b[0].map(x=>[pk(x),JSON.stringify(x)])); for (const x of a[0]) if (bm.get(pk(x))!==JSON.stringify(x)) console.log('POLICY CHANGED', pk(x));
 const fm=new Map(b[1].map(x=>[x.proname,x.m])); for (const x of a[1]) if (fm.get(x.proname)!==x.m) console.log('FUNC CHANGED', x.proname); }
