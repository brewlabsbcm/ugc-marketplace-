import AdminShell from '@/components/admin/AdminShell';
import SettingsTabs from '@/components/admin/SettingsTabs';
import TeamList from '@/components/admin/TeamList';
import { requireAdmin } from '@/lib/admin/guard';
import { ROLE_LABEL } from '@/lib/admin/staff';
import { getStaffList } from '@/lib/data/staff';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Settings · blackcoffee network' };

/** Your account for everyone; owners also manage the team here. */
export default async function AdminSettingsPage() {
  const session = await requireAdmin();
  const owner = session.role === 'owner';
  const team = owner ? await getStaffList() : null;

  return (
    <AdminShell pageTitle="Settings" pageSub="Your account, the admin team, and the lists forms choose from.">
      <SettingsTabs active="account" owner={owner} />
      <div className={styles.card}>
        <p className={styles.cardTitle}>Your account</p>
        <p className={styles.detailLabel}>Signed in as</p>
        <p className={styles.detailValue}>
          {session.name} · {session.email}
        </p>
        <p className={styles.detailLabel}>Access</p>
        <p className={styles.detailValue}>
          {ROLE_LABEL[session.role]}
          {!owner && ': everything except creators’ payment details, System health and the team list'}
        </p>
      </div>
      {team && <TeamList staff={team.staff} ready={team.ready} me={session.email} />}
    </AdminShell>
  );
}
