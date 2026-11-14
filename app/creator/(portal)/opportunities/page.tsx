import CreatorShell from '@/components/creator/CreatorShell';
import OpportunitiesList from '@/components/creator/OpportunitiesList';
import { requireCreator } from '@/lib/auth/current';
import { getOpportunities } from '@/lib/data/opportunities';

export const metadata = { title: 'Find work · blackcoffee network' };

export default async function CreatorOpportunitiesPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  await requireCreator();

  const opportunities = await getOpportunities();

  return (
    <CreatorShell
      pageTitle="Find work"
      pageSub="Open briefs from brands. Apply to the ones that fit you, then follow them under Applied. If the brand picks you, the brief moves to My campaigns."
    >
      <OpportunitiesList opportunities={opportunities} tab={searchParams.tab === 'applied' ? 'applied' : 'open'} />
    </CreatorShell>
  );
}
