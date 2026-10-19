import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import PaymentsTabs from '@/components/creator/PaymentsTabs';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getPayoutDetails } from '@/lib/data/payout';
import { getMyBriefs } from '@/lib/data/deliverable';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Payments · Blackcoffee Creator Network' };

export default async function CreatorPaymentsPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const [payoutDetails, briefs] = await Promise.all([getPayoutDetails(), getMyBriefs()]);

  return (
    <CreatorShell pageTitle="Payments" pageSub="Your bank details, and where each campaign's payment stands.">
      <PaymentsTabs payoutDetails={payoutDetails} briefs={briefs} />
    </CreatorShell>
  );
}
