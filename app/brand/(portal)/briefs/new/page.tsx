import BrandShell from '@/components/brand/BrandShell';
import CreateBriefPanel from '@/components/brand/CreateBriefPanel';
import { requireBrand } from '@/lib/auth/current';

export const metadata = { title: 'New brief · blackcoffee network' };

export default async function BrandCreateBriefPage() {
  await requireBrand();

  return (
    <BrandShell
      pageTitle="New brief"
      pageSub="Tell us what you need. BCN reviews it, picks creators for it and keeps you posted on your home page."
    >
      <CreateBriefPanel />
    </BrandShell>
  );
}
