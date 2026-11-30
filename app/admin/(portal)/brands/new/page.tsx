import AdminShell from '@/components/admin/AdminShell';
import BrandForm from '@/components/admin/BrandForm';
import { requireAdmin } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brand · blackcoffee network' };

export default async function NewBrandPage() {
  await requireAdmin();

  return (
    <AdminShell pageTitle="Add a brand" back={{ href: ROUTES.admin.brands, label: 'All brands' }}>
      <BrandForm mode="create" />
    </AdminShell>
  );
}
