import BrandShell from '@/components/brand/BrandShell';
import BrandApprovals from '@/components/brand/BrandApprovals';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals } from '@/lib/data/approvals';

export const metadata = { title: 'Approvals · blackcoffee network' };

export default async function BrandApprovalsPage() {
  await requireBrand();

  const approvals = await getBrandApprovals();

  return (
    <BrandShell
      pageTitle="Approvals"
      pageSub="Scripts and videos waiting for your sign-off. Open each one, then approve it or ask for changes."
    >
      <BrandApprovals approvals={approvals} />
    </BrandShell>
  );
}
