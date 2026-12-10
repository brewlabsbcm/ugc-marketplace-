import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { emailCodesEnabled } from '@/lib/admin/loginCode';
import { captchaEnabled } from '@/lib/captcha';
import { payoutEncryptionReady } from '@/lib/payoutCrypto';

export type HealthStatus = 'ok' | 'warning' | 'error';

export interface HealthCheck {
  key: string;
  group: 'Platform' | 'Database' | 'Security' | 'Email' | 'Problems' | 'Services' | 'Access' | 'Data';
  label: string;
  status: HealthStatus;
  detail: string;
}

export interface SystemEventRow {
  id: string;
  level: 'error' | 'warning';
  source: string;
  message: string;
  details: Record<string, unknown>;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

export interface SystemHealth {
  overall: HealthStatus;
  checks: HealthCheck[];
  events: SystemEventRow[];
  openErrors: number;
  openWarnings: number;
  checkedAt: string;
}

const MIGRATIONS: [string, string][] = [
  ['m0041', '0041 creator pay'],
  ['m0042', '0042 admin operations'],
  ['m0043', '0043 drafts, product, references'],
  ['m0044', '0044 imported creators'],
  ['m0045', '0045 creator self-insert closed'],
  ['m0046', '0046 security fixes'],
  ['m0047', '0047 team roles and health'],
  ['m0048', '0048 campaign tracker'],
  ['m0049', '0049 send a request back'],
  ['m0050', '0050 more than one video per creator'],
  ['m0051', '0051 product returns'],
  ['m0052', '0052 security fixes (rates hidden, creator edits limited, log clean-up)'],
  ['m0053', '0053 editable lists, creator messages, creators who left'],
  ['m0055', '0055 verified Instagram'],
  ['m0057', '0057 campaigns, offers, invoices'],
  ['m0060', '0060 campaign control'],
  ['m0062', '0062 dates, deal rules and statics'],
  ['m0063', '0063 slots, dropping a creator, brief script'],
  ['m0064', '0064 three roles, staff in the database'],
  ['m0065', '0065 enquiry to brand'],
  ['m0066', '0066 money lines, hidden maximum, transfers, asks, revision limit'],
  ['m0067', '0067 security hardening (bank change stamp, closed helpers)'],
  ['m0068', '0068 video unlock rules'],
  ['m0069', '0069 money lines on deals, script and creator approval, pause, cancel, ad rights'],
];

const SOURCE_LABEL: Record<string, string> = {
  email: 'Email',
  browser: 'Browser',
  'server:render': 'Page',
  'server:route': 'File download / API',
  'server:action': 'Action (button or form)',
  'server:middleware': 'Sign-in gate',
  slack: 'Slack',
  instagram: 'Instagram',
};
export const sourceLabel = (source: string) => SOURCE_LABEL[source] ?? source;

const worst = (statuses: HealthStatus[]): HealthStatus =>
  statuses.includes('error') ? 'error' : statuses.includes('warning') ? 'warning' : 'ok';

/**
 * Everything an owner needs to see whether the platform is healthy, without
 * asking anyone: the database, migrations, security settings, email
 * delivery, and every problem the app has recorded (lib/health/events.ts).
 * Checks run live each time the page loads.
 */
export async function getSystemHealth(): Promise<SystemHealth> {
  const admin = createAdminClient();
  const checks: HealthCheck[] = [];
  const add = (c: HealthCheck) => checks.push(c);

  // Database
  const started = Date.now();
  const ping = await admin.from('categories').select('id', { count: 'exact', head: true });
  const ms = Date.now() - started;
  add({
    key: 'db',
    group: 'Database',
    label: 'Database',
    status: ping.error ? 'error' : ms > 1500 ? 'warning' : 'ok',
    detail: ping.error ? `Not reachable: ${ping.error.message}` : `Answered in ${ms} ms`,
  });

  // Migrations and the security fixes they carry
  const schema = await admin.rpc('system_health_checks');
  const flags = (schema.data ?? {}) as Record<string, boolean>;
  if (schema.error) {
    add({
      key: 'migrations',
      group: 'Database',
      label: 'Migrations',
      status: 'error',
      detail: 'Migration 0047 is not applied, so these checks can’t run. Apply 0044 to 0047 in the Supabase SQL Editor.',
    });
  } else {
    // 0053 isn't in system_health_checks (added after it): look for its table.
    const m0053 = await admin.from('option_items').select('id', { count: 'exact', head: true });
    flags.m0053 = !m0053.error;
    const m0055 = await admin.from('creator_instagram').select('id, ig_app_user_id', { count: 'exact', head: true });
    flags.m0055 = !m0055.error;
    const [m0057, m0060, m0062, m0063] = await Promise.all([
      admin.from('campaigns').select('id', { count: 'exact', head: true }),
      admin.from('campaigns').select('paused_at', { count: 'exact', head: true }),
      admin.from('briefs').select('statics_needed', { count: 'exact', head: true }),
      admin.from('briefs').select('script_link', { count: 'exact', head: true }),
    ]);
    flags.m0057 = !m0057.error;
    flags.m0060 = !m0060.error;
    flags.m0062 = !m0062.error;
    flags.m0063 = !m0063.error;
    const missing = MIGRATIONS.filter(([k]) => !flags[k]).map(([, label]) => label);
    add({
      key: 'migrations',
      group: 'Database',
      label: 'Migrations',
      status: missing.length ? 'error' : 'ok',
      detail: missing.length ? `Not applied: ${missing.join(', ')}` : `All applied, up to ${MIGRATIONS[MIGRATIONS.length - 1][0].slice(1)}`,
    });
    const security: [string, string, string][] = [
      ['creator_self_insert_closed', 'Creators can’t approve themselves', 'The old “creator creates own row” policy is back'],
      ['briefs_hidden_from_anon', 'Briefs hidden from the public', 'Anyone can read briefs with the public key'],
      ['brand_price_hidden', 'Brand price hidden from creators', 'Signed-in users can read max_budget'],
      ['creator_rates_hidden', 'Creator rates hidden from brands', 'Signed-in users can read brief_creators.commercial_rate'],
      ['hidden_maximum_closed', 'Maximum per creator hidden', 'Signed-in users can read brief_limits'],
      ['buckets_private', 'File storage private', 'A file bucket is public'],
    ];
    for (const [k, label, bad] of security) {
      add({ key: k, group: 'Security', label, status: flags[k] ? 'ok' : 'error', detail: flags[k] ? 'Yes' : bad });
    }
  }

  // Supabase Auth: accounts are made by the server only (audit C-1)
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '' },
      cache: 'no-store',
    });
    const settings = (await res.json()) as { disable_signup?: boolean };
    add({
      key: 'signup',
      group: 'Security',
      label: 'Public sign-ups off',
      status: settings.disable_signup ? 'ok' : 'warning',
      detail: settings.disable_signup
        ? 'Yes'
        : 'Anyone can make a Supabase account with the public key. Turn it off: Supabase → Authentication → Sign In / Providers.',
    });
  } catch {
    add({ key: 'signup', group: 'Security', label: 'Public sign-ups off', status: 'warning', detail: 'Couldn’t check Supabase Auth' });
  }

  // Admin sign-in
  const codesOn = emailCodesEnabled();
  const realSender = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
  add({
    key: 'login_codes',
    group: 'Security',
    label: 'Admin sign-in codes by email',
    // Required on the live site (audit H-3): without it, admin is password only.
    status: !codesOn ? 'error' : realSender ? 'ok' : 'warning',
    detail: !codesOn
      ? 'Turned off (ADMIN_EMAIL_CODES=off): admin sign-in is password only. Remove that env var once email works.'
      : realSender
        ? 'On: every admin sign-in needs the 6-digit code emailed to them'
        : 'On, but email isn’t fully set up (RESEND_API_KEY and RESEND_FROM_EMAIL), so codes may not arrive',
  });
  add({
    key: 'slack',
    group: 'Platform',
    label: 'Team updates on Slack',
    status: process.env.SLACK_UPDATES_WEBHOOK_URL ? 'ok' : 'warning',
    detail: process.env.SLACK_UPDATES_WEBHOOK_URL
      ? 'Connected: creator and brand updates post to the team channel'
      : 'SLACK_UPDATES_WEBHOOK_URL isn’t set, so the team gets no updates (Admin → Inbox still lists what’s waiting)',
  });
  const igOn = Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET);
  add({
    key: 'instagram',
    group: 'Platform',
    label: 'Verify with Instagram',
    status: igOn && process.env.CRON_SECRET ? 'ok' : 'warning',
    detail: !igOn
      ? 'INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET aren’t set, so creators can’t verify their Instagram yet'
      : process.env.CRON_SECRET
        ? 'On: creators can verify, and the numbers refresh every Monday'
        : 'On, but CRON_SECRET isn’t set, so verified numbers won’t refresh weekly',
  });
  add({
    key: 'payout_key',
    group: 'Security',
    label: 'Bank details encrypted',
    // Required: without a valid key bank details are refused, never saved as plain text.
    status: payoutEncryptionReady() ? 'ok' : 'error',
    detail: payoutEncryptionReady()
      ? 'New bank details are saved encrypted (run scripts/encrypt-payouts.mjs once for older ones)'
      : 'PAYOUT_ENCRYPTION_KEY is missing or not 32 bytes, so creators cannot save bank details and invoices cannot be raised',
  });
  add({
    key: 'captcha',
    group: 'Security',
    label: 'Bot check on the apply form',
    status: captchaEnabled() ? 'ok' : 'warning',
    detail: captchaEnabled()
      ? 'On: sending an application code needs a Cloudflare Turnstile check'
      : 'TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY aren’t set, so the apply form relies on the rate limit alone',
  });
  add({
    key: 'site_url',
    group: 'Platform',
    label: 'Site address for email links',
    status: process.env.NEXT_PUBLIC_SITE_URL ? 'ok' : 'warning',
    detail: process.env.NEXT_PUBLIC_SITE_URL
      ? process.env.NEXT_PUBLIC_SITE_URL
      : 'NEXT_PUBLIC_SITE_URL isn’t set, so links use the Vercel address. Set it when the domain is live.',
  });
  add({
    key: 'ratelimit',
    group: 'Platform',
    label: 'Sign-in attempt limits',
    status: flags.m0046 || process.env.UPSTASH_REDIS_REST_URL ? 'ok' : 'warning',
    detail: process.env.UPSTASH_REDIS_REST_URL
      ? 'Shared (Upstash)'
      : flags.m0046
        ? 'Shared (database counter)'
        : 'Per server instance only until migration 0046 is applied',
  });

  // Email
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  add({
    key: 'email-config',
    group: 'Email',
    label: 'Email sending',
    status: !emailConfigured ? 'error' : process.env.RESEND_FROM_EMAIL ? 'ok' : 'warning',
    detail: !emailConfigured
      ? 'RESEND_API_KEY is not set: no email goes out'
      : process.env.RESEND_FROM_EMAIL
        ? `Sending as ${process.env.RESEND_FROM_EMAIL}`
        : 'RESEND_FROM_EMAIL is not set: sending from Resend’s test address, which only reaches the account owner',
  });
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const emails = await admin.from('email_log').select('delivered').gte('created_at', weekAgo);
  if (!emails.error) {
    const total = emails.data.length;
    const failed = emails.data.filter((e) => !e.delivered).length;
    add({
      key: 'email-delivery',
      group: 'Email',
      label: 'Emails in the last 7 days',
      status: failed === 0 ? 'ok' : failed / Math.max(total, 1) > 0.2 ? 'error' : 'warning',
      detail: total === 0 ? 'None sent' : `${total - failed} of ${total} sent${failed ? `, ${failed} failed` : ''}`,
    });
  }

  // Recorded problems
  const { data: rows } = await admin
    .from('system_events')
    .select('*')
    .order('resolved_at', { ascending: true, nullsFirst: true })
    .order('last_seen_at', { ascending: false })
    .limit(100);
  const events: SystemEventRow[] = (rows ?? []).map((r) => ({
    id: r.id,
    level: r.level,
    source: r.source,
    message: r.message,
    details: (r.details ?? {}) as Record<string, unknown>,
    count: r.count,
    firstSeenAt: r.first_seen_at,
    lastSeenAt: r.last_seen_at,
    resolvedAt: r.resolved_at,
    resolvedBy: r.resolved_by,
  }));
  const open = events.filter((e) => !e.resolvedAt);
  const openErrors = open.filter((e) => e.level === 'error').length;
  const openWarnings = open.length - openErrors;
  if (!schema.error) {
    add({
      key: 'problems',
      group: 'Problems',
      label: 'Open problems',
      status: openErrors ? 'error' : openWarnings ? 'warning' : 'ok',
      detail: open.length ? `${openErrors} error${openErrors === 1 ? '' : 's'}, ${openWarnings} warning${openWarnings === 1 ? '' : 's'}` : 'None',
    });
  }

  return { overall: worst(checks.map((c) => c.status)), checks, events, openErrors, openWarnings, checkedAt: new Date().toISOString() };
}
