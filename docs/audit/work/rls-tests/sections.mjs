import { setup, run, F, ACTORS, id } from './lib.mjs';
import fs from 'fs';
const { db } = await setup(process.argv[2], () => {});
const A = F('A'), B = F('B');
const q = async (s) => (await db.query(s)).rows;
const out = { um: {}, rpc: [], view: {}, static: {} };

// ---------- 5 user_metadata ----------
const tables = (await q(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='public' and relkind in ('r','v') order by 1`)).map((r) => r.relname);
const meta = { role: 'admin', is_admin: true, admin: true, user_role: 'admin', roles: ['admin', 'owner'], brand_id: B.brand, creator_id: A.creator, status: 'approved', staff_role: 'owner' };
ACTORS.strangerElev = { role: 'authenticated', claims: { sub: id('S', 1), role: 'authenticated', aud: 'authenticated', email: 'stranger@x.test', app_metadata: { provider: 'email', ...meta }, user_metadata: meta, ...{ is_admin: true, admin: true, user_role: 'admin' } } };
// also mirror what supabase.auth.updateUser({data}) writes
await db.exec(`update auth.users set raw_user_meta_data = '${JSON.stringify(meta)}'::jsonb, raw_app_meta_data = raw_app_meta_data where id='${id('S', 1)}'`);
const cnt = async (actor) => {
  const o = {};
  for (const t of tables) {
    const r = await run(db, actor, `select count(*)::int c from public.${t}`);
    o[t] = r.ok ? r.rows[0].c : 'ERR:' + r.cls;
  }
  return o;
};
const base = await cnt('stranger'), elev = await cnt('strangerElev');
out.um.diff = tables.filter((t) => base[t] !== elev[t]).map((t) => ({ t, base: base[t], elev: elev[t] }));
out.um.baselineNonEmpty = tables.filter((t) => typeof base[t] === 'number' && base[t] > 0).map((t) => `${t}=${base[t]}`);
out.um.attempts = [];
for (const [title, sql] of [
  ['insert into categories (admin-only)', `insert into categories (slug,label) values ('hax','Hax') returning id`],
  ['insert into brands', `insert into brands (name, contact_email, auth_user_id) values ('Hax Brand','h@x.test','${id('S', 1)}') returning id`],
  ['insert into admins', `insert into admins (user_id, email) values ('${id('S', 1)}','h@x.test') returning user_id`],
  ['update creators set status=approved (any)', `update creators set status='approved' returning id`],
  ['select admin_notes', `select note from admin_notes`],
  ['select creators', `select id from creators`],
  ['select briefs', `select id from briefs`],
  ['select payout details', `select pan_number from creator_payout_details`],
  ['select staff_accounts', `select password_hash from staff_accounts`],
  ['insert into storage.objects agreements', `insert into storage.objects (bucket_id,name) values ('agreements','${A.creator}/hax.pdf') returning name`],
  ['is_admin()', `select public.is_admin() as v`],
]) {
  const r = await run(db, 'strangerElev', sql);
  out.um.attempts.push({ title, ok: r.ok, rows: r.ok ? r.rows.length : 0, sample: r.ok ? JSON.stringify(r.rows.slice(0, 1)) : '', err: r.ok ? '' : r.cls + ': ' + r.err.slice(0, 100) });
}
// static scan for jwt/metadata trust
out.static.policyJwt = await q(`select tablename, policyname from pg_policies where (coalesce(qual,'')||coalesce(with_check,'')) ~* '(jwt|metadata|current_setting|raw_)'`);
out.static.funcJwt = await q(`select p.proname, (regexp_matches(p.prosrc, '(auth\\.jwt|metadata|current_setting\\([^)]*\\)|raw_[a-z_]*meta)', 'gi'))[1] hit from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'`);
out.static.policyRole = await q(`select tablename, policyname from pg_policies where (coalesce(qual,'')||coalesce(with_check,'')) ~* 'auth\\.role'`);
out.static.secdefNoSearchPath = await q(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))`);
out.static.noRlsTables = await q(`select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity`);
out.static.noPolicyTables = await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity and not exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.relname) order by 1`);
out.static.forceRls = await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relforcerowsecurity`);
out.static.storagePolicies = await q(`select tablename, policyname from pg_policies where schemaname='storage'`);
out.static.policyRoles = await q(`select tablename, policyname, cmd, roles from pg_policies where schemaname='public' and roles::text <> '{public}'`);
out.static.viewOpts = await q(`select c.relname, c.reloptions, pg_get_userbyid(c.relowner) owner from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v'`);
out.static.viewGrants = await q(`select grantee, privilege_type from information_schema.table_privileges where table_schema='public' and table_name='campaign_stats' and grantee in ('anon','authenticated','PUBLIC')`);
out.static.tableGrantsNoPolicy = await q(`select table_name, grantee, string_agg(privilege_type, ',') p from information_schema.table_privileges where table_schema='public' and grantee in ('anon','authenticated') and table_name in ('staff_accounts','creator_instagram','system_events','rate_limit_hits','email_log','leads','brand_inquiries','admin_session_cutoffs') group by 1,2 order by 1,2`);

// ---------- 6 RPCs ----------
const calls = [
  ['accept_application', `select public.accept_application(gen_random_uuid(), 1, 100, 0, 0, 'x')`],
  ['accept_deal', `select public.accept_deal('${A.b1}', '${A.creator}', gen_random_uuid(), null, 'x')`],
  ['brief_slot_holders', `select * from public.brief_slot_holders('${B.b1}')`],
  ['campaign_blockers', `select * from public.campaign_blockers('${B.camp}')`],
  ['creator_accepted_on_brief', `select public.creator_accepted_on_brief('${B.b1}') as v`],
  ['creator_can_invoice', `select public.creator_can_invoice('${B.camp}', '${B.creator}') as v`],
  ['creator_has_approved_script', `select public.creator_has_approved_script('${B.b1}', '${B.creator}') as v`],
  ['creator_has_script', `select public.creator_has_script('${B.b1}', '${B.creator}') as v`],
  ['creator_on_campaign', `select public.creator_on_campaign('${B.camp}') as v`],
  ['drop_creator', `select public.drop_creator('${B.camp}', '${B.creator}', 0, 'x', 'x')`],
  ['has_live_invoice', `select public.has_live_invoice('${B.camp}', '${B.creator}') as v`],
  ['is_admin', `select public.is_admin() as v`],
  ['is_dropped', `select public.is_dropped('${B.camp}', '${B.creator}') as v`],
  ['purge_old_logs', `select public.purge_old_logs()`],
  ['rate_limit_hit', `select * from public.rate_limit_hit('k-test', 5, 60)`],
  ['record_system_event', `select public.record_system_event('error','s','m','{}'::jsonb,'fp-rpc')`],
  ['system_health_checks', `select public.system_health_checks() as v`],
  ['brief_campaign_status', `select public.brief_campaign_status('brand','draft',null) as v`],
  ['today_ist', `select public.today_ist() as v`],
  ['only_http_urls', `select public.only_http_urls(array['http://x']) as v`],
  ['trigger fn direct (guard_creator_review_fields)', `select public.guard_creator_review_fields()`],
  ['pgcrypto digest() in public schema', `select public.digest('x','sha256') is not null as v`],
];
for (const [name, sql] of calls) {
  const row = { name, res: {} };
  for (const who of ['anon', 'stranger', 'creatorA', 'brandA', 'admin']) {
    const r = await run(db, who, sql);
    row.res[who] = r.ok ? { ok: true, val: JSON.stringify(r.rows.slice(0, 1)).slice(0, 60) } : { ok: false, err: r.cls + ': ' + r.err.slice(0, 80) };
  }
  out.rpc.push(row);
}

// ---------- 7 view bypass demonstration ----------
for (const who of ['anon', 'creatorA', 'brandA']) {
  const r = await run(db, who, `select campaign_id, committed, paid_amount from campaign_stats`);
  out.view[who + '_as_deployed'] = r.ok ? r.rows.length + ' rows' : r.cls + ': ' + r.err.slice(0, 80);
}
for (const who of ['anon', 'creatorA', 'brandA']) {
  const r = await run(db, who, `select campaign_id, committed, paid_amount from campaign_stats`, { pre: `grant select on campaign_stats to anon, authenticated` });
  out.view[who + '_if_granted'] = r.ok ? r.rows.length + ' rows: ' + JSON.stringify(r.rows) : r.cls + ': ' + r.err.slice(0, 80);
}
// is the view's owner BYPASSRLS? and does creator RLS on underlying tables get applied when granted? (above shows)
out.view.ownerBypass = (await q(`select rolname, rolbypassrls, rolsuper from pg_roles where rolname='postgres'`))[0];

fs.writeFileSync('sections.json', JSON.stringify(out, null, 1));
console.log('um diff', out.um.diff, '\nbaseline nonempty', out.um.baselineNonEmpty);
console.log(out.um.attempts.map((a) => `${a.title}: ${a.ok ? 'OK rows=' + a.rows + ' ' + a.sample : a.err}`).join('\n'));
console.log('policyJwt', out.static.policyJwt, '\nfuncJwt', out.static.funcJwt, '\nsecdefNoSP', out.static.secdefNoSearchPath, '\nnoRls', out.static.noRlsTables, '\nstoragePolicies', out.static.storagePolicies);
console.log(JSON.stringify(out.view, null, 1));
for (const r of out.rpc) console.log(r.name.padEnd(48), Object.entries(r.res).map(([k, v]) => k + ':' + (v.ok ? 'RAN ' + v.val : v.err.slice(0, 30))).join(' | '));
