import BrandShell from '@/components/brand/BrandShell';
import FinalVideos from '@/components/shared/FinalVideos';
import { requireBrand } from '@/lib/auth/current';
import { getFinalVideos } from '@/lib/data/videos';

export const metadata = { title: 'Videos · blackcoffee network' };

/** Every approved video for the brand, by campaign and brief, with its link. */
export default async function BrandVideosPage() {
  const brand = await requireBrand();
  const groups = await getFinalVideos({ brandId: brand.id });

  return (
    <BrandShell pageTitle="Videos" pageSub="Every approved video, by campaign and brief.">
      <FinalVideos groups={groups} showBrand={false} showCreator={true} empty="Approved videos show here, with their links, once BCN has approved them." />
    </BrandShell>
  );
}
