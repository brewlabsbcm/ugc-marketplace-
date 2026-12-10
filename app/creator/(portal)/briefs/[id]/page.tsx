import { notFound } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import { CampaignDetail } from '@/components/creator/MyBriefs';
import StatusPill from '@/components/shared/StatusPill';
import SummaryStrip from '@/components/shared/SummaryStrip';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs } from '@/lib/data/deliverable';
import { getShippingAddress } from '@/lib/data/address';
import { getOwnCreatorThreads } from '@/lib/data/creatorMessages';
import { deriveJourneyStage, stageTone, videoSlots } from '@/lib/journeyStage';
import { ROUTES } from '@/lib/routes';
import { currentRow } from '@/lib/domain/schedule';
import { formatDate } from '@/lib/utils';

export const metadata = { title: 'Campaign · blackcoffee network' };

/** One campaign: a summary, then every step for it in order. */
export default async function CreatorCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireCreator();
  const [briefs, address, threads] = await Promise.all([getMyBriefs(), getShippingAddress(), getOwnCreatorThreads()]);
  const b = briefs.find((x) => x.briefId === id);
  if (!b) notFound();

  const stage = deriveJourneyStage(b, true, true);
  const due = currentRow(b.schedule);
  const videos = videoSlots(b.deliverables);
  const approved = b.deliverables.videos.filter((v) => v.status === 'approved').length;

  return (
    <CreatorShell
      pageTitle={b.title}
      pageSub={b.brandName}
      back={{ href: ROUTES.creator.briefs, label: 'All campaigns' }}
      actions={<StatusPill status={stage} tone={stageTone(stage)} label={stage} />}
    >
      <SummaryStrip
        items={[
          { label: 'Your pay', value: b.pay !== null ? `₹${b.pay.toLocaleString('en-IN')}` : 'To be confirmed' },
          { label: 'Approved', value: `${approved} of ${videos}` },
          { label: due ? `${due.label} due` : 'Due', value: b.paused ? 'On hold' : due ? formatDate(due.due) : b.journey.videoDueDate ? formatDate(b.journey.videoDueDate) : 'Not set' },
          {
            label: 'Payment',
            value: b.journey.paymentCompletedAt ? 'Paid' : b.invoice.receivedAt ? 'Invoice sent' : b.journey.completedAt ? 'Send invoice' : 'After approval',
            hot: Boolean(b.journey.completedAt && !b.invoice.receivedAt && !b.journey.paymentCompletedAt),
          },
        ]}
      />
      <CampaignDetail b={b} hasAddress={Boolean(address)} threads={threads} />
    </CreatorShell>
  );
}
