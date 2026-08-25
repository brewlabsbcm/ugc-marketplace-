import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import ApprovedCreators from '@/components/admin/ApprovedCreators';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approved creators · blackcoffee. UGC' };

export default async function AdminApprovedPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [rows, categories] = await Promise.all([getCreatorQueue(), getCategories()]);

  return (
    <AdminShell
      pageTitle="Approved creators"
      pageSub="Every creator on the roster, sorted and filterable by category."
      sessionEmail={session.email}
    >
      <ApprovedCreators rows={rows} categories={categories} />
    </AdminShell>
  );
}
