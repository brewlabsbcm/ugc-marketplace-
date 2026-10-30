import StatusPill, { type Tone } from '@/components/shared/StatusPill';
import { adminBriefStatus, type AdminBriefStatusKey } from '@/lib/nextStep';
import type { Brief } from '@/lib/types';

const TONE: Record<AdminBriefStatusKey, Tone> = {
  request: 'warning',
  declined: 'danger',
  published: 'success',
  closed: 'neutral',
  unpublished: 'info',
};

/** One brief's status for BCN (see adminBriefStatus), the same pill on the
 *  brand's brief list, the all-briefs list and the brief's own overview. */
export default function BriefStatusPill({
  brief,
  acceptedCount,
}: {
  brief: Pick<Brief, 'origin' | 'review_status' | 'open_for_applications'>;
  acceptedCount: number;
}) {
  const { key, label } = adminBriefStatus(brief, acceptedCount);
  return <StatusPill status={key} tone={TONE[key]} label={label} />;
}
