import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import CreatorQueue from '@/components/admin/CreatorQueue';
import AllCreators from '@/components/admin/AllCreators';
import CreatorsTabs from '@/components/admin/CreatorsTabs';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Creators · blackcoffee. UGC' };

export default async function AdminCreatorsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [rows, categories] = await Promise.all([getCreatorQueue(), getCategories()]);

  return (
    <AdminShell
      pageTitle="Creators"
      pageSub="Review new applicants, or browse everyone already decided on."
      sessionEmail={session.email}
    >
      <CreatorsTabs
        applications={<CreatorQueue rows={rows} />}
        allCreators={<AllCreators rows={rows} categories={categories} />}
      />
    </AdminShell>
  );
}
