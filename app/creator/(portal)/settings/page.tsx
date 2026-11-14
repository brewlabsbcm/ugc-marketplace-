import CreatorShell from '@/components/creator/CreatorShell';
import SettingsPanel from '@/components/creator/SettingsPanel';
import { requireCreator } from '@/lib/auth/current';

export const metadata = { title: 'Account · blackcoffee network' };

export default async function CreatorSettingsPage() {
  const creator = await requireCreator();

  return (
    <CreatorShell
      pageTitle="Account"
      pageSub="Your login and account."
    >
      <SettingsPanel fullName={creator.full_name} email={creator.email ?? ''} />
    </CreatorShell>
  );
}
