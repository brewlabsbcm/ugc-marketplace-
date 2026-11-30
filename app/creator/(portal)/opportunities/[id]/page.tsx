import { notFound, redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import OpportunityDetail from '@/components/creator/OpportunityDetail';
import { requireCreator } from '@/lib/auth/current';
import { getBriefsWithDeal, getOpportunityDetail } from '@/lib/data/opportunities';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brief · blackcoffee network' };

export default async function OpportunityDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const creator = await requireCreator();

  // Already offered this brief (or agreed to it): the offer is answered under Offers.
  if ((await getBriefsWithDeal(creator.id, [params.id])).has(params.id)) redirect(ROUTES.creator.offers);

  // getOpportunityDetail is RLS-scoped the same way the list is, a brief
  // that isn't open_for_applications AND review_status='approved' comes
  // back null here regardless of why, so an unapproved brand brief 404s
  // instead of leaking that it exists.
  const opportunity = await getOpportunityDetail(params.id);
  if (!opportunity) notFound();

  return (
    <CreatorShell pageTitle={opportunity.title} pageSub={opportunity.brandName} back={{ href: ROUTES.creator.opportunities, label: 'Find work' }}>
      <OpportunityDetail opportunity={opportunity} />
    </CreatorShell>
  );
}
