import { redirect } from 'next/navigation';
import AgreementGate from '@/components/creator/AgreementGate';
import { requireCreator } from '@/lib/auth/current';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { CURRENT_AGREEMENT_VERSION } from '@/lib/agreement';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Creator agreement · blackcoffee network' };

export default async function CreatorAgreementPage() {
  const creator = await requireCreator({ approved: false, agreement: false });
  if (await hasAcceptedCurrentAgreement(creator.id)) redirect(ROUTES.creator.dashboard);

  return <AgreementGate version={CURRENT_AGREEMENT_VERSION} />;
}
