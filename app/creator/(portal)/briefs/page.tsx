import CreatorShell from '@/components/creator/CreatorShell';
import MyBriefs from '@/components/creator/MyBriefs';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs } from '@/lib/data/deliverable';

export const metadata = { title: 'Campaigns · blackcoffee network' };

export default async function CreatorCampaignsPage() {
  await requireCreator();
  const briefs = await getMyBriefs();

  return (
    <CreatorShell pageTitle="Campaigns" pageSub="Every campaign you’re on. Open one to see what to do next.">
      <MyBriefs briefs={briefs} />
    </CreatorShell>
  );
}
