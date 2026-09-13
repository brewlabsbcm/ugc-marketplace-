import type { Deliverable, DeliverableType } from '@/lib/types';
import styles from './brand.module.css';

const LABEL: Record<DeliverableType, string> = { script: 'Script', video: 'Video' };
const STATUS_TEXT: Record<Deliverable['status'], string> = {
  pending_admin: 'BCM is reviewing this',
  pending_brand: 'BCM is reviewing this',
  approved: 'Approved',
  rejected: 'Changes requested',
};

/** Read-only — BCM owns the whole script/video review now (see migration
 *  0016), the brand just watches it happen. Nothing renders for a
 *  deliverable that doesn't exist yet, or one BCM hasn't cleared (RLS hides
 *  pending_admin entirely). */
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
      <p className={styles.meta}>
        {LABEL[type]} — {STATUS_TEXT[deliverable.status]}
      </p>
      <p className={styles.meta} style={{ whiteSpace: 'pre-wrap', color: 'var(--bcm-crema)' }}>
        {deliverable.content}
      </p>
    </div>
  );
}
