import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import CreateBriefPanel from '@/components/brand/CreateBriefPanel';
import { getBrandDashboard } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee network' };

export default async function BrandCreateBriefPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  return (
    <BrandShell
      pageTitle="New brief"
      pageSub="Tell us what you need. BCN reviews it, picks creators for it and keeps you posted on your home page."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <CreateBriefPanel />
    </BrandShell>
  );
}
