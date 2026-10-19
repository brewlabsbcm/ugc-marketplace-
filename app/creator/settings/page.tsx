import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import SettingsPanel from '@/components/creator/SettingsPanel';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Account · Blackcoffee Creator Network' };

export default async function CreatorSettingsPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  return (
    <CreatorShell
      pageTitle="Account"
      pageSub="Your login and account."
      sessionName={creator.full_name}
      sessionEmail={creator.email}
    >
      <SettingsPanel fullName={creator.full_name} email={creator.email} rateBand={creator.rate_band} />
    </CreatorShell>
  );
}
