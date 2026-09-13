import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Settings · blackcoffee. UGC' };

/**
 * Deliberately minimal — nothing in the redesign spec defined what admin
 * settings should actually contain, so this just holds the nav slot and
 * session info rather than inventing content. Expand when there's a real
 * setting to put here.
 */
export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  return (
    <AdminShell pageTitle="Settings" sessionEmail={session.email}>
      <div className={styles.card}>
        <p className={styles.cardTitle}>Session</p>
        <p className={styles.detailLabel}>Signed in as</p>
        <p className={styles.detailValue}>{session.email}</p>
      </div>
    </AdminShell>
  );
}
