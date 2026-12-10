import AdminShell from '@/components/admin/AdminShell';
import BrandList from '@/components/admin/BrandList';
import SectionTabs from '@/components/admin/SectionTabs';
import { requireAdmin, requireCapability } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { getAllBriefs } from '@/lib/data/brief';
import { getLeads } from '@/lib/data/operations';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brands · blackcoffee network' };

/** Brands → Active: every brand account and its campaigns. Website
 *  enquiries that aren't a brand yet are on Brands → Leads. */
export default async function AdminBrandsPage() {
  await requireCapability('brands.create');

  const [brands, briefs, leads] = await Promise.all([getBrands(), getAllBriefs(), getLeads()]);
  const newLeads = leads.filter((l) => l.status === 'new').length;

  return (
    <AdminShell pageTitle="Brands">
      <SectionTabs
        label="Brands"
        tabs={[
          { label: 'Active', href: ROUTES.admin.brands, active: true, count: brands.filter((b) => b.status === 'active').length },
          { label: 'Leads', href: ROUTES.admin.leads, active: false, count: newLeads, hot: newLeads > 0 },
        ]}
      />
      <BrandList brands={brands} briefs={briefs} />
    </AdminShell>
  );
}
