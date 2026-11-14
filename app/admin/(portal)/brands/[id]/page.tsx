import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import { ROUTES } from '@/lib/routes';
import BrandForm from '@/components/admin/BrandForm';
import BriefList from '@/components/admin/BriefList';
import BrandOverviewCard from '@/components/admin/BrandOverviewCard';
import { getBrandOverview } from '@/lib/data/brandOverview';
import { requireAdmin } from '@/lib/admin/guard';
import { getBrandById } from '@/lib/data/brand';
import { getBriefsForBrand } from '@/lib/data/brief';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Brand · blackcoffee network' };

export default async function EditBrandPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  await requireAdmin();

  const [brand, briefs] = await Promise.all([getBrandById(params.id), getBriefsForBrand(params.id)]);
  if (!brand) notFound();
  const overview = await getBrandOverview(brand, briefs);

  return (
    <AdminShell
      pageTitle={brand.name}
      pageSub={brand.contact_email ?? 'No login email yet'}
      back={{ href: ROUTES.admin.brands, label: 'All brands' }}
    >
      <BrandOverviewCard brandId={brand.id} overview={overview} />
      <div className="u-mt-6 u-mb-5">
        <BriefList brandId={brand.id} briefs={briefs} />
      </div>
      <details className={styles.editDetails} open={!brand.contact_email}>
        <summary>Details and login{!brand.contact_email && ' (no login email yet)'}</summary>
        <BrandForm
          mode="edit"
          brandId={brand.id}
          hasPassword={Boolean(brand.password_set_at)}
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
