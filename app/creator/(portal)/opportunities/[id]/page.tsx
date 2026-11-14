import { notFound } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import OpportunityDetail from '@/components/creator/OpportunityDetail';
import { requireCreator } from '@/lib/auth/current';
import { getOpportunityDetail } from '@/lib/data/opportunities';

export const metadata = { title: 'Brief · blackcoffee network' };

export default async function OpportunityDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  await requireCreator();

  // getOpportunityDetail is RLS-scoped the same way the list is — a brief
  // that isn't open_for_applications AND review_status='approved' comes
  // back null here regardless of why, so an unapproved brand brief 404s
  // instead of leaking that it exists.
  const opportunity = await getOpportunityDetail(params.id);
  if (!opportunity) notFound();

  return (
    <CreatorShell pageTitle={opportunity.title} pageSub={opportunity.brandName}>
      <OpportunityDetail opportunity={opportunity} />
    </CreatorShell>
  );
}
