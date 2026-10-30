import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandsBriefsTabBar from '@/components/admin/BrandsBriefsTabBar';
import LeadsList from '@/components/admin/LeadsList';
import { getAdminSession } from '@/lib/admin/guard';
import { getLeads } from '@/lib/data/operations';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Leads · blackcoffee. UGC' };

export default async function AdminLeadsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const leads = await getLeads();

  return (
    <AdminShell pageTitle="Brands & Briefs" pageSub="Enquiries from the website, waiting to be followed up." sessionEmail={session.email}>
      <BrandsBriefsTabBar active="leads" />
      <LeadsList leads={leads} />
    </AdminShell>
  );
}
