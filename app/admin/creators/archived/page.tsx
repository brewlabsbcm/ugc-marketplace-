import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import ArchivedCreators from '@/components/admin/ArchivedCreators';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Archive · blackcoffee. UGC' };

export default async function AdminArchivedPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const rows = await getCreatorQueue();

  return (
    <AdminShell
      pageTitle="Archive"
      pageSub="Rejected creators. Kept, not deleted."
      sessionEmail={session.email}
    >
      <ArchivedCreators rows={rows} />
    </AdminShell>
  );
}
