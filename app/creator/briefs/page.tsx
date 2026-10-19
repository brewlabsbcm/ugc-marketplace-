import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import MyBriefs from '@/components/creator/MyBriefs';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getMyBriefs } from '@/lib/data/deliverable';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Projects · Blackcoffee Creator Network' };

export default async function CreatorBriefsPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const briefs = await getMyBriefs();

  return (
    <CreatorShell pageTitle="Projects" pageSub="Submit a script, then a video, for each brand that's accepted you.">
      <MyBriefs briefs={briefs} />
    </CreatorShell>
  );
}
