import { notFound, redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandBriefView, { type BriefTabKey } from '@/components/brand/BrandBriefView';
import SummaryStrip from '@/components/shared/SummaryStrip';
import Tabs from '@/components/shared/Tabs';
import Button from '@/components/shared/Button';
import { requireBrand } from '@/lib/auth/current';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals, getBrandScripts } from '@/lib/data/approvals';
import { getBrandBriefVideos } from '@/lib/data/videos';
import { getBriefMessages, getReferenceFiles } from '@/lib/data/operations';
import { brandBriefProgress } from '@/lib/nextStep';
import { createClient } from '@/lib/supabase/server';
import { brandBriefPath, brandCampaignPath, ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';

export const metadata = { title: 'Brief · blackcoffee network' };

const TABS: { key: BriefTabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'creators', label: 'Creators' },
  { key: 'videos', label: 'Videos' },
  { key: 'messages', label: 'Messages' },
];

/**
 * One brief, for the brand: a summary of the campaign (creators, videos
 * approved against due, the deadline, what's waiting on them), then a tab
 * each for the brief, its creators, the files BCN sent, and messages.
 */
export default async function BrandBriefPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab: rawTab }] = await Promise.all([params, searchParams]);
  const brand = await requireBrand();
  const found = await getBrandDashboard();
  const entry = found?.briefs.find((b) => b.brief.id === id);
  if (!entry) notFound();
  // An old draft was never sent: there is nothing to look at.
  if (entry.brief.review_status === 'draft') redirect(ROUTES.brand.campaigns);

  const campaignId = (entry.brief as { campaign_id?: string | null }).campaign_id ?? null;
  const [allApprovals, messages, filesByBrief, videos, { data: campaign }] = await Promise.all([
    getBrandApprovals(),
    getBriefMessages(createClient(), id),
    getReferenceFiles([id]),
    getBrandBriefVideos(brand.id, id),
    campaignId ? createClient().from('campaigns').select('id, name').eq('id', campaignId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  // Only creators BCN sent for approval wait on the brand now: videos are BCN's to approve.
  const approvals = allApprovals.filter((a) => a.briefId === id && !a.stageLabel.toLowerCase().startsWith('video'));
  const progress = brandBriefProgress(entry.brief, entry.shortlist);
  const tab = (TABS.some((t) => t.key === rawTab) ? rawTab : 'overview') as BriefTabKey;

  const working = entry.shortlist.filter((c) => c.decision === 'accepted').length;
  const videosStep = progress.steps.find((s) => s.label === 'Videos approved');
  const scripts = await getBrandScripts(brand.id);
  const waiting = approvals.filter((a) => a.status === 'pending').length + scripts.filter((s) => s.briefId === id && s.status === 'pending').length;
  const unreadFromBcn = messages.at(-1)?.author === 'bcn';

  return (
    <BrandShell
      pageTitle={entry.brief.title}
      pageSub={progress.status}
      back={campaign ? { href: brandCampaignPath(campaign.id), label: campaign.name } : { href: ROUTES.brand.campaigns, label: 'Campaigns' }}
      actions={
        waiting > 0 ? (
          <Button href={ROUTES.brand.approvals}>Review {waiting} waiting</Button>
        ) : undefined
      }
    >
      <SummaryStrip
        items={[
          {
            label: 'Creators',
            value: entry.brief.creators_needed ? `${working} of ${entry.brief.creators_needed}` : String(working),
          },
          {
            label: 'Videos approved',
            value: videosStep?.count ? `${videosStep.count.done} of ${videosStep.count.of}` : '0',
          },
          { label: 'Waiting for you', value: String(waiting), hot: waiting > 0 },
          { label: 'Deadline', value: entry.brief.deadline ? formatDate(entry.brief.deadline) : 'Not set' },
        ]}
      />
      <Tabs
        label="Brief sections"
        tabs={TABS.map((t) => ({
          label: t.label,
          href: t.key === 'overview' ? brandBriefPath(id) : `${brandBriefPath(id)}?tab=${t.key}`,
          active: t.key === tab,
          count:
            t.key === 'creators' ? working : t.key === 'videos' ? videos.length : t.key === 'messages' ? messages.length : undefined,
          hot: (t.key === 'creators' && waiting > 0) || (t.key === 'messages' && unreadFromBcn),
        }))}
      />
      <BrandBriefView
        tab={tab}
        entry={entry}
        progress={progress}
        approvals={approvals}
        videos={videos}
        messages={messages}
        files={filesByBrief[id] ?? []}
      />
    </BrandShell>
  );
}
