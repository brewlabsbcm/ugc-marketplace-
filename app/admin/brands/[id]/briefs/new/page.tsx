import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefForm from '@/components/admin/BriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrandById } from '@/lib/data/brand';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee. UGC' };

export default async function NewBriefPage({ params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [brand, rows, categories] = await Promise.all([
    getBrandById(params.id),
    getCreatorQueue(),
    getCategories(),
  ]);
  if (!brand) notFound();

  const approvedCreators = rows.filter((c) => c.status === 'approved');

  return (
    <AdminShell pageTitle={`New brief · ${brand.name}`} pageSub="Pick a shortlist and save." sessionEmail={session.email}>
      <BriefForm mode="create" brandId={brand.id} approvedCreators={approvedCreators} categories={categories} />
    </AdminShell>
  );
}
