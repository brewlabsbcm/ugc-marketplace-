import { notFound } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandHome from '@/components/brand/BrandHome';
import { getBrandDashboard } from '@/lib/data/brief';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals } from '@/lib/data/approvals';

export const metadata = { title: 'Home · blackcoffee network' };

export default async function BrandHomePage() {
  await requireBrand();
  const found = await getBrandDashboard();
  if (!found) notFound();

  const approvals = await getBrandApprovals();

  return (
    <BrandShell
      pageTitle={found.brand.name}
      pageSub="Here's what needs you, and where every brief stands."
    >
      <BrandHome briefs={found.briefs} approvals={approvals} />
    </BrandShell>
  );
}
