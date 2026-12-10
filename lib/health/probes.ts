import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { HealthCheck } from '@/lib/data/health';
import type { Database } from '@/lib/database.types';

/**
 * Live probes of what the platform depends on and of who can read what.
 * Each one is timed and has a five second limit, so one slow service
 * can't hang the page.
 */

async function timed<T>(run: () => Promise<T>, limitMs = 5000): Promise<{ value?: T; ms: number; error?: string }> {
  const started = Date.now();
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`No answer in ${limitMs / 1000} s`)), limitMs)),
    ]);
    return { value, ms: Date.now() - started };
  } catch (error) {
    return { ms: Date.now() - started, error: error instanceof Error ? error.message : String(error) };
  }
}

/** The services every action relies on: Supabase Auth, Storage, Resend. */
export async function probeServices(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

  const [auth, storage, resend] = await Promise.all([
    timed(async () => {
      const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon }, cache: 'no-store' });
      if (!res.ok) throw new Error(`Answered ${res.status}`);
      return true;
    }),
    timed(async () => {
      const { data, error } = await createAdminClient().storage.listBuckets();
      if (error) throw new Error(error.message);
      return data.map((b) => b.name);
    }),
    timed(async () => {
      const key = process.env.RESEND_API_KEY;
      if (!key) throw new Error('RESEND_API_KEY is not set');
      const res = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
      const body = (await res.json().catch(() => null)) as { name?: string; data?: { name: string; status: string }[] } | null;
      // A key that may only send is refused here and still sends: not a fault.
      if (body?.name === 'restricted_api_key') return { sendOnly: true, data: undefined };
      if (res.status === 401 || res.status === 403) throw new Error('Resend refused the API key');
      if (!res.ok) throw new Error(`Resend answered ${res.status}`);
      return { sendOnly: false, data: body?.data };
    }),
  ]);

  const speed = (ms: number) => (ms > 2000 ? 'warning' : 'ok');

  checks.push({
    key: 'svc-auth',
    group: 'Services',
    label: 'Logins (Supabase Auth)',
    status: auth.error ? 'error' : speed(auth.ms),
    detail: auth.error ? `Not reachable: ${auth.error}` : `Answered in ${auth.ms} ms`,
  });
  checks.push({
    key: 'svc-storage',
    group: 'Services',
    label: 'File storage (agreements, references)',
    status: storage.error ? 'error' : speed(storage.ms),
    detail: storage.error ? `Not reachable: ${storage.error}` : `${storage.value?.length ?? 0} buckets, answered in ${storage.ms} ms`,
  });

  const fromDomain = process.env.RESEND_FROM_EMAIL?.match(/@([^>\s]+)/)?.[1]?.toLowerCase();
  const domain = resend.value?.data?.find((d) => d.name.toLowerCase() === fromDomain);
  checks.push({
    key: 'svc-resend',
    group: 'Services',
    label: 'Email (Resend)',
    status: resend.error ? 'error' : resend.value?.sendOnly ? speed(resend.ms) : !domain ? 'warning' : domain.status === 'verified' ? speed(resend.ms) : 'error',
    detail: resend.error
      ? resend.error
      : resend.value?.sendOnly
        ? 'This key can only send, so the domain can’t be checked from here. Email results are listed under Email.'
        : !domain
        ? `Reachable, but the sending domain ${fromDomain ?? '(none)'} isn’t in this Resend account`
        : domain.status === 'verified'
          ? `${domain.name} verified, answered in ${resend.ms} ms`
          : `${domain.name} is ${domain.status}: emails won’t send until it’s verified in Resend`,
  });

  return checks;
}

/**
 * Reads the database as an anonymous visitor would, with the public key.
 * Every one of these must come back empty or refused; anything else means
 * a security rule (RLS) has been loosened.
 */
export async function probeAccess(): Promise<HealthCheck[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const anon = createSupabaseClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const tables = [
    ['creators', 'Creator profiles'],
    ['creator_payout_details', 'Bank details'],
    ['creator_shipping_addresses', 'Shipping addresses'],
    ['brands', 'Brand accounts'],
    ['briefs', 'Briefs'],
    ['brief_creators', 'Who is on which campaign, and their pay'],
    ['deliverables', 'Videos and scripts'],
    ['brief_messages', 'Brand messages'],
    ['staff_accounts', 'Admin team'],
    ['system_events', 'Error log'],
  ] as const;

  const results = await Promise.all(
    tables.map(async ([table, label]) => {
      const { data, error } = await anon.from(table).select('*').limit(1);
      return { table, label, rows: data?.length ?? 0, error };
    })
  );

  const leaks = results.filter((r) => r.rows > 0);
  const checks: HealthCheck[] = [
    {
      key: 'access-anon',
      group: 'Access',
      label: 'Visitors can’t read private data',
      status: leaks.length ? 'error' : 'ok',
      detail: leaks.length
        ? `Readable without logging in: ${leaks.map((l) => l.label).join(', ')}. Check the RLS policies on ${leaks.map((l) => l.table).join(', ')}.`
        : `Checked ${results.filter((r) => !isMissingSchema(r.error)).length} tables with the public key: all closed`,
    },
  ];

  const lists = await anon.from('categories').select('id').limit(1);
  checks.push({
    key: 'access-lists',
    group: 'Access',
    label: 'Public lists readable (application form)',
    status: lists.error || !lists.data?.length ? 'error' : 'ok',
    detail: lists.error ? `The application form can’t load categories: ${lists.error.message}` : 'Categories load for visitors',
  });

  return checks;
}
