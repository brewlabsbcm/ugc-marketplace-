import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import SettingsPanel from '@/components/creator/SettingsPanel';
import { getCurrentCreator } from '@/lib/data/creator';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Settings · blackcoffee. UGC' };

export default async function CreatorSettingsPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  return (
    <CreatorShell
      pageTitle="Settings"
      pageSub="Your login and account."
      sessionName={creator.full_name}
      sessionEmail={creator.email}
    >
      <SettingsPanel />
    </CreatorShell>
  );
}
