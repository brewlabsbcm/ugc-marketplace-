import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import MyBriefs from '@/components/creator/MyBriefs';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getMyBriefs } from '@/lib/data/deliverable';
import { getShippingAddress } from '@/lib/data/address';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'My campaigns · blackcoffee network' };

export default async function CreatorBriefsPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const [briefs, address] = await Promise.all([getMyBriefs(), getShippingAddress()]);

  return (
    <CreatorShell
      pageTitle="My campaigns"
      pageSub="Every brand that picked you. Each card says what to do now: sign, shoot, submit."
    >
      <MyBriefs briefs={briefs} hasAddress={Boolean(address)} />
    </CreatorShell>
  );
}
