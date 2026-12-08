import { setup, run } from './lib.mjs';
const { db } = await setup(process.argv[2], ()=>{});
for (const a of ['anon','creatorA','brandA']) { const r = await run(db, a, `truncate table public.leads`); console.log(a, r.ok ? 'TRUNCATE SUCCEEDED' : r.err); }
