import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import HealthBar from '@/components/admin/HealthBar';
import HealthEvents from '@/components/admin/HealthEvents';
import StatusPill from '@/components/shared/StatusPill';
import { getAdminSession } from '@/lib/admin/guard';
import { getSystemHealth, sourceLabel, type HealthCheck } from '@/lib/data/health';
import { ROUTES } from '@/lib/routes';
import { formatDateTime } from '@/lib/utils';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'System health · blackcoffee. UGC' };
export const dynamic = 'force-dynamic';

const TONE = { ok: 'success', warning: 'warning', error: 'danger' } as const;
const LABEL = { ok: 'OK', warning: 'Check', error: 'Fix' } as const;
const GROUPS: HealthCheck['group'][] = ['Problems', 'Platform', 'Database', 'Security', 'Email'];

/** Owners only. Live checks plus every problem the app has recorded. */
export default async function SystemHealthPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);
  if (session.role !== 'owner') notFound();
  const health = await getSystemHealth();
  const labels = Object.fromEntries(health.events.map((e) => [e.source, sourceLabel(e.source)]));

  return (
    <AdminShell pageTitle="System health" pageSub={`Checked ${formatDateTime(health.checkedAt)}. Reload for a fresh check.`} sessionEmail={session.email}>
      <div style={{ marginBottom: '1.5rem' }}>
        <HealthBar health={health} />
      </div>
      <HealthEvents events={health.events} labels={labels} />
      {GROUPS.map((group) => {
        const checks = health.checks.filter((c) => c.group === group);
        if (checks.length === 0) return null;
        return (
          <div key={group} className={styles.card}>
            <p className={styles.cardTitle}>{group}</p>
            {checks.map((c) => (
              <div key={c.key} className={styles.checkRow}>
                <span>
                  <StatusPill status={c.status} tone={TONE[c.status]} label={LABEL[c.status]} /> {c.label}
                </span>
                <span className={styles.muted}>{c.detail}</span>
              </div>
            ))}
          </div>
        );
      })}
    </AdminShell>
  );
}
