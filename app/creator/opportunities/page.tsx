import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import OpportunitiesList from '@/components/creator/OpportunitiesList';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getOpportunities } from '@/lib/data/opportunities';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Opportunities · Blackcoffee Creator Network' };

export default async function CreatorOpportunitiesPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const opportunities = await getOpportunities();

  return (
    <CreatorShell pageTitle="Opportunities" pageSub="Open briefs you can put yourself forward for.">
      <OpportunitiesList opportunities={opportunities} />
    </CreatorShell>
  );
}
