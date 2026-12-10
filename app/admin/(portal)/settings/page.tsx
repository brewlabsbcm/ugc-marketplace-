import AdminShell from '@/components/admin/AdminShell';
import { can } from '@/lib/permissions';
import SettingsTabs from '@/components/admin/SettingsTabs';
import { requireAdmin } from '@/lib/admin/guard';
import { ROLE_LABEL } from '@/lib/admin/roles';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Settings · blackcoffee network' };

/** Your own account. Owners have the team and roles on the next tab. */
export default async function AdminSettingsPage() {
  const session = await requireAdmin();

  return (
    <AdminShell pageTitle="Settings">
      <SettingsTabs active="account" owner={can(session.role, 'staff.manage')} />
      <div className={styles.card}>
        <p className={styles.detailLabel}>Name</p>
        <p className={styles.detailValue}>{session.name}</p>
        <p className={styles.detailLabel}>Email</p>
        <p className={styles.detailValue}>{session.email}</p>
        <p className={styles.detailLabel}>Role</p>
        <p className={styles.detailValue}>{ROLE_LABEL[session.role]}</p>
      </div>
    </AdminShell>
  );
}
