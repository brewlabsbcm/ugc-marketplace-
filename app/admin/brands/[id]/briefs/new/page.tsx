import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefForm from '@/components/admin/BriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrandById } from '@/lib/data/brand';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee. UGC' };

export default async function NewBriefPage({ params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [brand, categories] = await Promise.all([getBrandById(params.id), getCategories()]);
  if (!brand) notFound();

  return (
    <AdminShell
      pageTitle={`New brief · ${brand.name}`}
      pageSub="Save the brief, then shortlist creators from its Actions tab."
      sessionEmail={session.email}
    >
      <BriefForm mode="create" brandId={brand.id} categories={categories} />
    </AdminShell>
  );
}
