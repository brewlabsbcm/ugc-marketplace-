import type { Deliverable, DeliverableType } from '@/lib/types';
import styles from './brand.module.css';

const VIDEO_STATUS_TEXT: Record<Deliverable['status'], string> = {
  pending_admin: 'BCM is reviewing this',
  pending_brand: 'BCM is reviewing this',
  approved: 'Approved',
  rejected: 'Changes requested',
};

/**
 * Read-only — BCM owns the whole review now (see migration 0016), the
 * brand just watches it happen. Nothing renders for a deliverable that
 * doesn't exist yet, or one BCM hasn't cleared (RLS hides pending_admin
 * entirely).
 *
 * Script and video are deliberately NOT symmetric here. A script is
 * admin-authored and handed over finalized — shareScript() only ever
 * writes it as `approved`, there's no pending/rejected state for a script
 * to ever be in from the brand's side, so it's shown as a plain "Script"
 * with no status line at all: no approval, review, or revision language
 * that would imply a workflow that doesn't exist for it. Video keeps the
 * real pending/approved/rejected cycle unchanged, since that one does
 * involve creator resubmission and admin review.
 */
export default function DeliverableReview({
  type,
  deliverable,
}: {
  type: DeliverableType;
  deliverable: Deliverable | null;
}) {
  if (!deliverable) return null;

  return (
    <div style={{ marginTop: '0.6rem' }}>
      <p className={styles.meta}>{type === 'script' ? 'Script' : `Video — ${VIDEO_STATUS_TEXT[deliverable.status]}`}</p>
      <p className={styles.meta} style={{ whiteSpace: 'pre-wrap', color: 'var(--bcm-crema)' }}>
        {deliverable.content}
      </p>
    </div>
  );
}
