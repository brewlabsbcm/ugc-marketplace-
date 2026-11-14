import CreatorShell from '@/components/creator/CreatorShell';
import DashboardOverview from '@/components/creator/DashboardOverview';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs } from '@/lib/data/deliverable';
import { getOpportunities } from '@/lib/data/opportunities';

export const metadata = { title: 'Home · blackcoffee network' };

/** An approved creator's home: what to do next. */
export default async function CreatorDashboardPage() {
  const creator = await requireCreator();
  const [briefs, opportunities] = await Promise.all([getMyBriefs(), getOpportunities()]);
  const openToApply = opportunities.filter((o) => !o.applicationStatus).length;

  return (
    <CreatorShell pageTitle={`Hi, ${creator.full_name.split(' ')[0]}`} pageSub="Here’s what to do next.">
      <DashboardOverview briefs={briefs} openToApply={openToApply} />
    </CreatorShell>
  );
}
