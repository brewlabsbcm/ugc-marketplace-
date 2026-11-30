import CreatorShell from '@/components/creator/CreatorShell';
import OpportunitiesList from '@/components/creator/OpportunitiesList';
import { requireCreator } from '@/lib/auth/current';
import { countWaitingOffers } from '@/lib/data/creatorMoney';
import { getOpportunities } from '@/lib/data/opportunities';

export const metadata = { title: 'Find work · blackcoffee network' };

export default async function CreatorOpportunitiesPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  const creator = await requireCreator();

  const [opportunities, waitingOffers] = await Promise.all([getOpportunities(), countWaitingOffers(creator.id)]);

  return (
    <CreatorShell pageTitle="Find work">
      <OpportunitiesList opportunities={opportunities} tab={searchParams.tab === 'applied' ? 'applied' : 'open'} waitingOffers={waitingOffers} />
    </CreatorShell>
  );
}
