import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandList from '@/components/admin/BrandList';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brands · blackcoffee. UGC' };

export default async function AdminBrandsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const brands = await getBrands();

  return (
    <AdminShell
      pageTitle="Brands"
      pageSub="Brand accounts, their shortlists, and accept/reject decisions."
      sessionEmail={session.email}
    >
      <BrandList brands={brands} />
    </AdminShell>
  );
}
