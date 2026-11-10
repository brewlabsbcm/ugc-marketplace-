import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandForm from '@/components/admin/BrandForm';
import BriefList from '@/components/admin/BriefList';
import BrandOverviewCard from '@/components/admin/BrandOverviewCard';
import { getBrandOverview } from '@/lib/data/brandOverview';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrandById } from '@/lib/data/brand';
import { getBriefsForBrand } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Brand · blackcoffee. UGC' };

export default async function EditBrandPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [brand, briefs] = await Promise.all([getBrandById(params.id), getBriefsForBrand(params.id)]);
  if (!brand) notFound();
  const overview = await getBrandOverview(brand, briefs);

  return (
    <AdminShell pageTitle={brand.name} pageSub={brand.contact_email ?? 'No contact email yet'} sessionEmail={session.email}>
      <BrandOverviewCard brandId={brand.id} overview={overview} />
      <div style={{ margin: '2.4rem 0' }}>
        <BriefList brandId={brand.id} briefs={briefs} />
      </div>
      <details className={styles.editDetails} open={!brand.contact_email}>
        <summary>Edit brand details{!brand.contact_email && ' (no contact email yet)'}</summary>
        <BrandForm
          mode="edit"
          brandId={brand.id}
          initialValues={{
            name: brand.name,
            contactEmail: brand.contact_email ?? '',
            contactPhone: brand.contact_phone ?? '',
            status: brand.status,
          }}
        />
      </details>
    </AdminShell>
  );
}
