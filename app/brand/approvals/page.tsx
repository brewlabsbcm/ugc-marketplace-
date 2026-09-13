import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import ApprovalsQueue, { type PendingApproval } from '@/components/brand/ApprovalsQueue';
import { getBrandDashboard } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approvals · blackcoffee. UGC' };

export default async function BrandApprovalsPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const pending: PendingApproval[] = found.briefs.flatMap(({ brief, shortlist }) =>
    shortlist
      .filter((creator) => creator.decision === 'pending')
      .map((creator) => ({ briefId: brief.id, briefTitle: brief.title, creator }))
  );

  return (
    <BrandShell
      pageTitle="Approvals"
      pageSub="Creators waiting on your decision, across every brief."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email}
    >
      <ApprovalsQueue items={pending} />
    </BrandShell>
  );
}
