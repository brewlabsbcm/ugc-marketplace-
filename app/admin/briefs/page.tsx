import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefsList from '@/components/admin/BriefsList';
import BrandsBriefsTabBar from '@/components/admin/BrandsBriefsTabBar';
import { getAdminSession } from '@/lib/admin/guard';
import { getAllBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee. UGC' };

export default async function AdminBriefsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const briefs = await getAllBriefs();

  return (
    <AdminShell pageTitle="Brands & Briefs" pageSub="Every campaign, across every brand." sessionEmail={session.email}>
      <BrandsBriefsTabBar active="briefs" />
      <BriefsList briefs={briefs} />
    </AdminShell>
  );
}
