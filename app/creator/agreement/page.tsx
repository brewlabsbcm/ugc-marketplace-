import { redirect } from 'next/navigation';
import AgreementGate from '@/components/creator/AgreementGate';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { CURRENT_AGREEMENT_VERSION } from '@/lib/agreement';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Creator Agreement · blackcoffee. UGC' };

export default async function CreatorAgreementPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);

  const accepted = await hasAcceptedCurrentAgreement(creator.id);
  if (accepted) redirect(ROUTES.creator.dashboard);

  return <AgreementGate version={CURRENT_AGREEMENT_VERSION} />;
}
