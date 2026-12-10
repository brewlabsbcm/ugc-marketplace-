import AdminShell from '@/components/admin/AdminShell';
import BriefsList, { type BriefsTab } from '@/components/admin/BriefsList';
import SectionTabs from '@/components/admin/SectionTabs';
import { requireAdmin } from '@/lib/admin/guard';
import { visibleCampaignIds } from '@/lib/admin/scope';
import { getAllBriefs, getReturnedBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee network' };

const TABS: BriefsTab[] = ['needs', 'running', 'setup', 'finished', 'all'];

/** Briefs → Active: every brief BCN is running, once accepted (a brand's
 *  request) or created (BCN's own). Requests waiting for review are on
 *  their own tab, /admin/briefs/requests. */
export default async function AdminBriefsPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ tab?: string; mine?: string }> }) {
  const searchParams = await searchParamsPromise;
  const session = await requireAdmin();

  const [briefs, returned] = await Promise.all([getAllBriefs(), getReturnedBriefs()]);
  const only = await visibleCampaignIds(session);
  const active = briefs.filter((b) => b.review_status === 'approved' && (only === null || (b.campaign_id && only.includes(b.campaign_id))));
  const requests = briefs.filter((b) => b.origin === 'brand' && b.review_status === 'pending').length;
  const tab = TABS.find((t) => t === searchParams.tab) ?? 'all';

  return (
    <AdminShell pageTitle="Briefs">
      <SectionTabs
        label="Briefs"
        tabs={[
          { label: 'Requests', href: ROUTES.admin.briefRequests, active: false, count: requests + returned.length, hot: requests > 0 },
          { label: 'Active', href: ROUTES.admin.briefs, active: true, count: active.length },
        ]}
      />
      <BriefsList briefs={active} tab={tab} mine={searchParams.mine === '1'} sessionEmail={session.email} />
    </AdminShell>
  );
}
