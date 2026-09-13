import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AllCreators from '@/components/admin/AllCreators';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'All creators · blackcoffee. UGC' };

export default async function AdminAllCreatorsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [rows, categories] = await Promise.all([getCreatorQueue(), getCategories()]);

  return (
    <AdminShell
      pageTitle="All creators"
      pageSub="Everyone already decided on — approved and rejected, one filterable list."
      sessionEmail={session.email}
    >
      <AllCreators rows={rows} categories={categories} />
    </AdminShell>
  );
}
