import { creatorSchedule, type ScheduleRow } from '@/lib/domain/schedule';
import { videoSummary, type ShortlistEntry } from '@/lib/journeyStage';
import { todayIST } from '@/lib/dates';

/** One creator's steps and dates, from what is already on their row. */
export function scheduleFor(
  entry: Pick<ShortlistEntry, 'journey' | 'deliverables'>,
  facts: { finalDelivery: string | null; extraDays: number; paused: boolean; needsProduct: boolean }
): ScheduleRow[] {
  const j = entry.journey;
  const videos = videoSummary(entry.deliverables);
  return creatorSchedule({
    finalDelivery: facts.finalDelivery,
    extraDays: facts.extraDays,
    videoDue: j.videoDueDate,
    today: todayIST(),
    paused: facts.paused,
    needsProduct: facts.needsProduct,
    done: {
      agreement: Boolean(j.mouReceivedAt || j.finalizedAt),
      product: j.shippingStatus === 'delivered',
      script: entry.deliverables.scripts.some((s) => s.status === 'approved'),
      // Sent and not sent back counts as the creator's part done.
      video: Boolean(j.completedAt) || videos.submitted - videos.rejected >= videos.expected,
    },
  });
}
