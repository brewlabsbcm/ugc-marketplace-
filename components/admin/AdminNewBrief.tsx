'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm from '@/components/brand/CreateBriefForm';
import { addCreatorsPath, ROUTES } from '@/lib/routes';

/** Briefs → New brief: the brand's own brief form (CreateBriefForm) with a
 *  brand picked first. Saving opens its creators step; cancelling goes back
 *  to the campaign. */
export default function AdminNewBrief({
  brands,
  initialBrandId,
  campaignId,
  campaignDue,
}: {
  brands: { id: string; name: string }[];
  initialBrandId?: string;
  /** Added from a campaign: saved into it, and back to it afterwards. */
  campaignId?: string;
  campaignDue?: string | null;
}) {
  const router = useRouter();
  const campaignHref = campaignId ? `${ROUTES.admin.campaigns}/${campaignId}` : null;
  return (
    <CreateBriefForm
      admin={{ brands, initialBrandId, campaignId }}
      campaignDue={campaignDue}
      onCancel={() => router.push(campaignHref ?? ROUTES.admin.briefs)}
      onDone={(briefId, _brandId, newCampaignId) => router.push(briefId && newCampaignId ? addCreatorsPath(newCampaignId, briefId) : (campaignHref ?? ROUTES.admin.campaigns))}
    />
  );
}
