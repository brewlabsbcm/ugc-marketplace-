import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefsList, { defaultBriefsTab, type BriefsTab } from '@/components/admin/BriefsList';
import BrandsBriefsTabBar from '@/components/admin/BrandsBriefsTabBar';
import { getAdminSession } from '@/lib/admin/guard';
import { getAllBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee. UGC' };

const TABS: BriefsTab[] = ['requests', 'unpublished', 'published', 'closed', 'all'];

export default async function AdminBriefsPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ tab?: string; mine?: string }> }) {
  const searchParams = await searchParamsPromise;
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const briefs = await getAllBriefs();
  const tab = TABS.find((t) => t === searchParams.tab) ?? defaultBriefsTab(briefs);

  return (
    <AdminShell pageTitle="Brands & Briefs" pageSub="Requests from brands, then everything BCN is running." sessionEmail={session.email}>
      <BrandsBriefsTabBar active="briefs" />
      <BriefsList briefs={briefs} tab={tab} mine={searchParams.mine === '1'} sessionEmail={session.email} />
    </AdminShell>
  );
}
