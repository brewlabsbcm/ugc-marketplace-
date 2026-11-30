'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm from '@/components/brand/CreateBriefForm';
import { ROUTES } from '@/lib/routes';

/** Briefs → New brief: the brand's own brief form (CreateBriefForm) with a
 *  brand picked first. Saving opens the new brief; cancelling goes back to
 *  the Briefs list. */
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
      onDone={(briefId, brandId) =>
        router.push(campaignHref ? `${campaignHref}?tab=briefs` : briefId && brandId ? `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}` : ROUTES.admin.briefs)
      }
    />
  );
}
