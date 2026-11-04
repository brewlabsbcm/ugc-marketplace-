import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import OpportunitiesList from '@/components/creator/OpportunitiesList';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getOpportunities } from '@/lib/data/opportunities';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Find work · blackcoffee network' };

export default async function CreatorOpportunitiesPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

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
