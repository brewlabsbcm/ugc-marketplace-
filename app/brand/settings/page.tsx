import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import SettingsPanel from '@/components/brand/SettingsPanel';
import { getBrandDashboard } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Settings · blackcoffee. UGC' };

export default async function BrandSettingsPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  return (
    <BrandShell
      pageTitle="Settings"
      pageSub="Your login and account."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <SettingsPanel />
    </BrandShell>
  );
}
