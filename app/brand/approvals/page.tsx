import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandApprovals from '@/components/brand/BrandApprovals';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approvals · blackcoffee network' };

export default async function BrandApprovalsPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const approvals = await getBrandApprovals();

  return (
    <BrandShell
      pageTitle="Approvals"
      pageSub="Scripts and videos waiting for your sign-off. Open each one, then approve it or ask for changes."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <BrandApprovals approvals={approvals} />
    </BrandShell>
  );
}
