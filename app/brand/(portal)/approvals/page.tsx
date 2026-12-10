import BrandShell from '@/components/brand/BrandShell';
import BrandApprovals from '@/components/brand/BrandApprovals';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals, getBrandScripts } from '@/lib/data/approvals';
import { getBrandCreatorProfiles } from '@/lib/data/brandCreators';

export const metadata = { title: 'Approvals · blackcoffee network' };

/** Creators and scripts BCN has put in front of the brand for its say. Videos aren't approved here: the brand sees them and comments. */
export default async function BrandApprovalsPage() {
  const brand = await requireBrand();

  const [approvals, scripts] = await Promise.all([getBrandApprovals(), getBrandScripts(brand.id)]);
  const profiles = await getBrandCreatorProfiles(brand.id, approvals.filter((a) => a.stageLabel === 'Creator').map((a) => a.creatorId));

  return (
    <BrandShell pageTitle="Approvals">
      <BrandApprovals approvals={approvals} scripts={scripts} profiles={profiles} />
    </BrandShell>
  );
}
