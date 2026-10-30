import { cx } from '@/lib/utils';
import styles from './StatusPill.module.css';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const STATUS_TONE: Record<string, Tone> = {
  approved: 'success',
  delivered: 'success',
  live: 'success',
  accepted: 'info',
  in_review: 'warning',
  pending: 'warning',
  requested: 'warning',
  applied: 'neutral',
  rejected: 'danger',
  declined: 'danger',
  flagged: 'danger',
  submitted: 'neutral',
  shortlisted: 'info',
  selected: 'success',
  passed: 'danger',
  open: 'success',
  closed: 'neutral',
};

const LABEL: Record<string, string> = {
  in_review: 'In review',
};

/**
 * `status` is the usual DB enum value, tone/label inferred from it. Pass
 * `tone`/`label` explicitly instead when the thing being shown isn't a real
 * status value — e.g. a free-text journey-stage sentence (see
 * lib/journeyStage.ts's `stageTone`) that has no entry in STATUS_TONE.
 */
export default function StatusPill({
  status,
  tone,
  label,
}: {
  status: string;
  tone?: Tone;
  label?: string;
}) {
  const resolvedTone = tone ?? STATUS_TONE[status] ?? 'neutral';
  // Sentence case: a bare enum value gets its first letter capitalised
  // here, and a caller's label is shown as written. (CSS capitalize turned
  // sentence labels like "Agreement waiting for your signature" into Title
  // Case.)
  const raw = label ?? LABEL[status] ?? status.replace(/_/g, ' ');
  const resolvedLabel = raw.charAt(0).toUpperCase() + raw.slice(1);
  return <span className={cx(styles.pill, styles[resolvedTone])}>{resolvedLabel}</span>;
}
