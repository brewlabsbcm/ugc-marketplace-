import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import SettingsTabs from '@/components/admin/SettingsTabs';
import HealthEvents from '@/components/admin/HealthEvents';
import HealthActions from '@/components/admin/HealthActions';
import JourneyBoard from '@/components/admin/JourneyBoard';
import StatusPill from '@/components/shared/StatusPill';
import { requireAdmin } from '@/lib/admin/guard';
import { getSystemHealth, sourceLabel, type HealthCheck, type HealthStatus } from '@/lib/data/health';
import { getJourneySteps } from '@/lib/health/journeys';
import { probeAccess, probeServices } from '@/lib/health/probes';
import { probeDataIntegrity } from '@/lib/health/integrity';
import { formatDateTime } from '@/lib/utils';
import styles from '@/components/admin/admin.module.css';
import health from './health.module.css';

export const metadata = { title: 'System health · blackcoffee network' };
export const dynamic = 'force-dynamic';

const TONE = { ok: 'success', warning: 'warning', error: 'danger' } as const;
const LABEL = { ok: 'OK', warning: 'Check', error: 'Fix' } as const;
const HEADLINE: Record<HealthStatus, string> = {
  ok: 'Everything is working',
  warning: 'Working, with things to look at',
  error: 'Something needs fixing',
};

const SECTIONS: { group: HealthCheck['group']; title: string; sub: string }[] = [
  { group: 'Services', title: 'Services', sub: 'What every page and action depends on, checked live.' },
  { group: 'Access', title: 'Who can read what', sub: 'The database read as a visitor who isn’t logged in.' },
  { group: 'Data', title: 'Data checks', sub: 'Records that contradict each other or break a rule. Each says what to do.' },
  { group: 'Security', title: 'Security settings', sub: 'The protections the security audits put in place.' },
  { group: 'Database', title: 'Database', sub: 'Reachable, and every migration applied.' },
  { group: 'Email', title: 'Email', sub: 'Sending, and what happened to the last week’s emails.' },
  { group: 'Platform', title: 'Platform', sub: 'Settings in Vercel the platform needs.' },
];

const worst = (statuses: HealthStatus[]): HealthStatus =>
  statuses.includes('error') ? 'error' : statuses.includes('warning') ? 'warning' : 'ok';

/**
 * Owners only. Everything that has to work for creators, brands and BCN to
 * reach each other: every hand-off between them, the services underneath,
 * who can read what, and every problem the app has recorded.
 */
export default async function SystemHealthPage() {
  const session = await requireAdmin();
  if (session.role !== 'owner') notFound();

  const [base, services, access, journeys, data] = await Promise.all([getSystemHealth(), probeServices(), probeAccess(), getJourneySteps(), probeDataIntegrity()]);
  const checks = [...services, ...access, ...data, ...base.checks.filter((c) => c.group !== 'Problems')];
  const overall = worst([...checks.map((c) => c.status), base.openErrors ? 'error' : base.openWarnings ? 'warning' : 'ok']);
  const labels = Object.fromEntries(base.events.map((e) => [e.source, sourceLabel(e.source)]));
  const failing = checks.filter((c) => c.status !== 'ok');
  const lateJourneys = journeys.filter((j) => j.status !== 'ok');

  return (
    <AdminShell
      pageTitle="Settings"
      pageSub="Your account, the admin team, and the lists forms choose from."
      actions={<HealthActions />}
    >
      <SettingsTabs active="health" owner />

      <section className={health.summary} data-status={overall} aria-live="polite">
        <span className={health.dot} data-status={overall} aria-hidden="true" />
        <div>
          <h2 className={health.headline}>{HEADLINE[overall]}</h2>
          <p className={health.summaryText}>
            {checks.length - failing.length} of {checks.length} checks pass
            {lateJourneys.length > 0 && ` · ${lateJourneys.length} hand-off${lateJourneys.length === 1 ? '' : 's'} running late`}
            {base.openErrors + base.openWarnings > 0 && ` · ${base.openErrors + base.openWarnings} open problem${base.openErrors + base.openWarnings === 1 ? '' : 's'}`}
            {' · '}checked {formatDateTime(base.checkedAt)}
          </p>
        </div>
      </section>

      <section className={health.section}>
        <h2 className={health.sectionTitle}>Between creators, brands and BCN</h2>
        <p className={health.sectionSub}>
          Who is waiting on whom right now, and for how long. Open a row to deal with it.
        </p>
        <JourneyBoard steps={journeys} />
      </section>

      <section className={health.section}>
        <h2 className={health.sectionTitle}>Problems the app recorded</h2>
        <p className={health.sectionSub}>Server errors, page crashes, emails that didn’t send and Slack posts that failed.</p>
        <HealthEvents events={base.events} labels={labels} />
      </section>

      <div className={health.grid}>
        {SECTIONS.map(({ group, title, sub }) => {
          const groupChecks = checks.filter((c) => c.group === group);
          if (groupChecks.length === 0) return null;
          return (
            <section key={group} className={styles.card}>
              <h2 className={health.cardTitle}>{title}</h2>
              <p className={health.sectionSub}>{sub}</p>
              <ul className={health.checks}>
                {groupChecks.map((c) => (
                  <li key={c.key} className={health.check}>
                    <StatusPill status={c.status} tone={TONE[c.status]} label={LABEL[c.status]} />
                    <div>
                      <p className={health.checkLabel}>{c.label}</p>
                      <p className={health.checkDetail}>{c.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </AdminShell>
  );
}
