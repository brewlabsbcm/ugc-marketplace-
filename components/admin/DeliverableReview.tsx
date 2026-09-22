'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { adminReviewDeliverable, markDeliverableUnderReview } from '@/app/actions/brief';
import type { Deliverable } from '@/lib/types';
import styles from './admin.module.css';

const STATUS_TEXT: Record<Deliverable['status'], string> = {
  pending_admin: 'Submitted — awaiting review',
  pending_brand: 'Awaiting your review',
  approved: 'Approved',
  rejected: 'Rejected',
};

/**
 * Video only — the only deliverable admin still reviews (see migration
 * 0016; the script is admin-authored via ScriptShare, nothing to review).
 *
 * A submitted video (`pending_admin`) now has two distinct moments instead
 * of one: "just submitted" (`admin_review_started_at` still null — the only
 * action available is explicitly starting review) and "under review" (that
 * timestamp set — Approve/Reject now show). Before this, both were the same
 * instant and Approve/Reject were available the moment a creator hit
 * submit, with nothing admin ever clicked to get there.
 */
export default function DeliverableReview({
  deliverable,
  brandId,
  briefId,
  onReviewed,
}: {
  deliverable: Deliverable | null;
  brandId: string;
  briefId: string;
  /** Fires after a successful approve/reject — lets a flat list (the
   *  action-required queue) drop the row without a full refetch. */
  onReviewed?: () => void;
}) {
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [isStarting, startStarting] = useTransition();
  // The `deliverable` prop comes from data a parent Server Component fetched
  // once — a successful action here doesn't make that prop change on its
  // own, so without this the button would flip back to "Mark as under
  // review" until the page is manually refreshed even though the database
  // is already correct. This tracks the transition locally so it reflects
  // immediately.
  const [startedLocally, setStartedLocally] = useState(false);

  if (!deliverable) {
    return (
      <div className={styles.expandBody} style={{ marginTop: '0.4rem' }}>
        <p className={styles.muted}>Video: not submitted yet</p>
      </div>
    );
  }

  const underReview = Boolean(deliverable.admin_review_started_at) || startedLocally;

  const startReview = () => {
    setError('');
    startStarting(async () => {
      const result = await markDeliverableUnderReview(deliverable.id, brandId, briefId);
      if (!result.ok) setError(result.message);
      else setStartedLocally(true);
    });
  };

  const review = (decision: 'approved' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await adminReviewDeliverable(deliverable.id, decision, feedback, brandId, briefId);
      if (!result.ok) setError(result.message);
      else {
        setFeedback('');
        onReviewed?.();
      }
    });
  };

  return (
    <div style={{ marginTop: '0.6rem' }}>
      <p className={styles.detailLabel}>
        Video (rev {deliverable.revision}) —{' '}
        {deliverable.status === 'pending_admin' && underReview ? 'Under review' : STATUS_TEXT[deliverable.status]}
      </p>
      <p className={styles.detailValue} style={{ marginBottom: '0.4rem' }}>
        {deliverable.content}
      </p>
      {error && <p className={styles.queueError}>{error}</p>}

      {deliverable.status === 'pending_admin' && !underReview && (
        <div className={styles.actions}>
          <Button variant="secondary" size="small" disabled={isStarting} onClick={startReview}>
            {isStarting ? 'Marking' : 'Mark as under review'}
          </Button>
        </div>
      )}

      {deliverable.status === 'pending_admin' && underReview && (
        <div className={styles.actions}>
          <input
            className={styles.filterSelect}
            style={{ flex: 1 }}
            placeholder="Feedback if rejecting (optional)"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={isPending}
          />
          <Button variant="secondary" size="small" disabled={isPending} onClick={() => review('approved')}>
            Approve
          </Button>
          <Button variant="danger" size="small" disabled={isPending} onClick={() => review('rejected')}>
            Reject
          </Button>
        </div>
      )}
    </div>
  );
}
