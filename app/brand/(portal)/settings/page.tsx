import BrandShell from '@/components/brand/BrandShell';
import SettingsPanel from '@/components/brand/SettingsPanel';
import { requireBrand } from '@/lib/auth/current';

export const metadata = { title: 'Settings · blackcoffee network' };

export default async function BrandSettingsPage() {
  await requireBrand();

  return (
    <BrandShell
      pageTitle="Settings"
    >
      <SettingsPanel />
    </BrandShell>
  );
}
