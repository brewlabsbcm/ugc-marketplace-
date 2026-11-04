import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import DashboardOverview from '@/components/creator/DashboardOverview';
import PendingStage from '@/components/shared/PendingStage';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getMyBriefs } from '@/lib/data/deliverable';
import { getOpportunities } from '@/lib/data/opportunities';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Home · blackcoffee network' };

/**
 * The real landing page for an approved creator now (see DECISIONS.md
 * 2026-09-16) — used to be a pure redirect straight to Briefs. Everyone not
 * yet approved (applied, in-review, rejected, or a self-deactivated
 * account, which reuses `rejected` — see app/actions/creator-settings.ts)
 * still gets the same neutral waiting stage, no chrome, unchanged.
 */
export default async function CreatorDashboardPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);

  if (creator.status !== 'approved') return <PendingStage submittedAt={creator.created_at} />;

  const [briefs, opportunities] = await Promise.all([getMyBriefs(), getOpportunities()]);
  const openToApply = opportunities.filter((o) => !o.applicationStatus).length;

  return (
    <CreatorShell
      pageTitle={`Hi, ${creator.full_name.split(' ')[0]}`}
      pageSub="Here's what to do next."
      sessionName={creator.full_name}
      sessionEmail={creator.email ?? undefined}
    >
      <DashboardOverview briefs={briefs} openToApply={openToApply} />
    </CreatorShell>
  );
}
