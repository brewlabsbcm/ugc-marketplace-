import BrandShell from '@/components/brand/BrandShell';
import BrandApprovals from '@/components/brand/BrandApprovals';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals } from '@/lib/data/approvals';
import { getBrandCreatorProfiles } from '@/lib/data/brandCreators';

export const metadata = { title: 'Approvals · blackcoffee network' };

/** Creators BCN has put in front of the brand for its say. Videos aren't approved here: the brand sees them on the brief and comments. */
export default async function BrandApprovalsPage() {
  const brand = await requireBrand();

  const approvals = await getBrandApprovals();
  const profiles = await getBrandCreatorProfiles(brand.id, approvals.filter((a) => a.stageLabel === 'Creator').map((a) => a.creatorId));

  return (
    <BrandShell pageTitle="Approvals" pageSub="Creators BCN suggests for your briefs. See their profile, then approve or decline.">
      <BrandApprovals approvals={approvals} profiles={profiles} />
    </BrandShell>
  );
}
