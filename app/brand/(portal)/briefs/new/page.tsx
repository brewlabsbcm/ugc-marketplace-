import BrandShell from '@/components/brand/BrandShell';
import CreateBriefPanel from '@/components/brand/CreateBriefPanel';
import { requireBrand } from '@/lib/auth/current';
import { getBrandCampaign } from '@/lib/data/brandCampaigns';
import { brandCampaignPath, ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee network' };

/** A new campaign request, or (with ?campaign=) another brief in one of the brand's campaigns. */
export default async function BrandCreateBriefPage({ searchParams }: { searchParams: Promise<{ campaign?: string }> }) {
  const brand = await requireBrand();
  const { campaign: campaignId } = await searchParams;
  const campaign = campaignId ? await getBrandCampaign(brand.id, campaignId) : null;
  const open = campaign && campaign.status !== 'completed' && campaign.status !== 'cancelled' && campaign.status !== 'paused' ? campaign : null;

  return (
    <BrandShell
      pageTitle={open ? 'Add a brief' : 'Request a campaign'}
      pageSub={
        open
          ? `Another brief for ${open.name}. BCN reviews it and picks creators for it.`
          : 'Tell us what you need. BCN reviews it, picks creators for it and keeps you posted here.'
      }
      back={open ? { href: brandCampaignPath(open.id), label: open.name } : { href: ROUTES.brand.campaigns, label: 'Campaigns' }}
    >
      <CreateBriefPanel campaignId={open?.id} />
    </BrandShell>
  );
}
