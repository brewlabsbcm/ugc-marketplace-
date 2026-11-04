import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import HealthBar from '@/components/admin/HealthBar';
import TeamList from '@/components/admin/TeamList';
import { getAdminSession } from '@/lib/admin/guard';
import { ROLE_LABEL } from '@/lib/admin/staff';
import { getSystemHealth } from '@/lib/data/health';
import { getStaffList } from '@/lib/data/staff';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Settings · blackcoffee. UGC' };

/** Your account for everyone; for owners also System health and the team. */
export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);
  const owner = session.role === 'owner';
  const [health, team] = owner ? await Promise.all([getSystemHealth(), getStaffList()]) : [null, null];

  return (
    <AdminShell pageTitle="Settings" sessionEmail={session.email}>
      {health && (
        <div style={{ marginBottom: '1.5rem' }}>
          <HealthBar health={health} />
        </div>
      )}
      <div className={styles.card}>
        <p className={styles.cardTitle}>Your account</p>
        <p className={styles.detailLabel}>Signed in as</p>
        <p className={styles.detailValue}>
          {session.name} · {session.email}
        </p>
        <p className={styles.detailLabel} style={{ marginTop: '0.8rem' }}>
          Access
        </p>
        <p className={styles.detailValue}>
          {ROLE_LABEL[session.role]}
          {!owner && ' · everything except creators’ payment details, System health and the team list'}
        </p>
      </div>
      {team && <TeamList staff={team.staff} ready={team.ready} me={session.email} />}
    </AdminShell>
  );
}
