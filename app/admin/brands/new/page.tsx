import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandForm from '@/components/admin/BrandForm';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brand · blackcoffee. UGC' };

export default async function NewBrandPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  return (
    <AdminShell pageTitle="New brand" pageSub="Set up their account. Add briefs after." sessionEmail={session.email}>
      <BrandForm mode="create" />
    </AdminShell>
  );
}
