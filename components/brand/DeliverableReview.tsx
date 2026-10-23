import type { Deliverable } from '@/lib/types';
import styles from './brand.module.css';

/**
 * Script only now — video was dropped from here on purpose. A script is
 * admin-authored and handed over finalized (shareScript() only ever writes
 * it as `approved`), so it's shown as a plain "Script" with no status
 * line: no approval/review/revision language that would imply a workflow
 * that doesn't exist for it. Video used to render here too (read-only,
 * duplicating what admin's "Send to brand for approval" already shows on
 * the Approvals tab) — removed as a second, actionless source of truth for
 * the same status; the Approvals tab is the one place a brand now sees
 * and acts on a video.
 */
export default function DeliverableReview({ deliverable }: { deliverable: Deliverable | null }) {
  if (!deliverable) return null;

  return (
    <div style={{ marginTop: '0.6rem' }}>
      <p className={styles.meta}>Script</p>
      <p className={styles.meta} style={{ whiteSpace: 'pre-wrap', color: 'var(--bcm-crema)' }}>
        {deliverable.content}
      </p>
    </div>
  );
}
