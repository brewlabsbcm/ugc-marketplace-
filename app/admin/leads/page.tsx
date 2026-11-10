import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import LeadsList from '@/components/admin/LeadsList';
import SectionTabs from '@/components/admin/SectionTabs';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { getLeads } from '@/lib/data/operations';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Leads · blackcoffee. UGC' };

/** Brands → Leads: website enquiries, waiting to be followed up. */
export default async function AdminLeadsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [leads, brands] = await Promise.all([getLeads(), getBrands()]);
  const newLeads = leads.filter((l) => l.status === 'new').length;

  return (
    <AdminShell pageTitle="Brands" pageSub="Enquiries from the website, waiting to be followed up." sessionEmail={session.email}>
      <SectionTabs
        label="Brands"
        tabs={[
          { label: 'Active', href: ROUTES.admin.brands, active: false, count: brands.filter((b) => b.status === 'active').length },
          { label: 'Leads', href: ROUTES.admin.leads, active: true, count: newLeads, hot: newLeads > 0 },
        ]}
      />
      <LeadsList leads={leads} />
    </AdminShell>
  );
}
