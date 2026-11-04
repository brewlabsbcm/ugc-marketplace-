import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandHome from '@/components/brand/BrandHome';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Home · Blackcoffee Creator Network' };

export default async function BrandHomePage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const approvals = await getBrandApprovals();

  return (
    <BrandShell
      pageTitle={found.brand.name}
      pageSub="Here's what needs you, and where every brief stands."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <BrandHome briefs={found.briefs} approvals={approvals} />
    </BrandShell>
  );
}
