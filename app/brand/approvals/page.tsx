import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandApprovals from '@/components/brand/BrandApprovals';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approvals · Blackcoffee Creator Network' };

export default async function BrandApprovalsPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const approvals = await getBrandApprovals();

  return (
    <BrandShell
      pageTitle="Approvals"
      pageSub="Whatever BCN needs your sign-off on, in one place."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email}
    >
      <BrandApprovals approvals={approvals} />
    </BrandShell>
  );
}
