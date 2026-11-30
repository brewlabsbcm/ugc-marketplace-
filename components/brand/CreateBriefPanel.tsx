'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm, { type BrandBriefDraft } from './CreateBriefForm';
import { brandCampaignPath, ROUTES } from '@/lib/routes';

/** Thin page-level wrapper around CreateBriefForm for the New brief and
 *  Edit brief screens: cancel, save or send all go back where the brand
 *  came from (the campaign, when adding to one; otherwise Campaigns). */
export default function CreateBriefPanel({ existing, campaignId, campaignDue }: { existing?: BrandBriefDraft; campaignId?: string; campaignDue?: string | null }) {
  const router = useRouter();
  const back = () => {
    router.push(campaignId ? brandCampaignPath(campaignId) : ROUTES.brand.campaigns);
  };
  return <CreateBriefForm existing={existing} campaignId={campaignId} campaignDue={campaignDue} onCancel={back} onDone={back} />;
}
