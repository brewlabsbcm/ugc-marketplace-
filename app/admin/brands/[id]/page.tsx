import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandForm from '@/components/admin/BrandForm';
import BriefList from '@/components/admin/BriefList';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrandById } from '@/lib/data/brand';
import { getBriefsForBrand } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brand · blackcoffee. UGC' };

export default async function EditBrandPage({ params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [brand, briefs] = await Promise.all([getBrandById(params.id), getBriefsForBrand(params.id)]);
  if (!brand) notFound();

  return (
    <AdminShell pageTitle={brand.name} pageSub={brand.contact_email} sessionEmail={session.email}>
      <BrandForm
        mode="edit"
        brandId={brand.id}
        initialValues={{
          name: brand.name,
          contactEmail: brand.contact_email,
          contactPhone: brand.contact_phone ?? '',
          status: brand.status,
        }}
      />
      <div style={{ marginTop: '2.4rem' }}>
        <BriefList brandId={brand.id} briefs={briefs} />
      </div>
    </AdminShell>
  );
}
