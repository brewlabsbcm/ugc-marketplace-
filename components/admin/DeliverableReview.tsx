'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { adminReviewDeliverable } from '@/app/actions/brief';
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
 * Approve/Reject show the moment a video is submitted — there used to be a
 * "Mark as under review" claim-step in between (an `admin_review_started_at`
 * stamp), but it never gated anything beyond its own button text, so it's
 * gone. The "Send to brand for approval" control admin may still raise on
 * this same stage (SendApprovalControl in CreatorJourney.tsx) is unrelated
 * and untouched.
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
  const [confirm, confirmDialog] = useConfirm();

  if (!deliverable) {
    return (
      <div className={styles.expandBody} style={{ marginTop: '0.4rem' }}>
        <p className={styles.muted}>Video: not submitted yet</p>
      </div>
    );
  }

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
        Video (rev {deliverable.revision}) — {STATUS_TEXT[deliverable.status]}
      </p>
      <p className={styles.detailValue} style={{ marginBottom: '0.4rem' }}>
        {deliverable.content}
      </p>
      {error && <p className={styles.queueError}>{error}</p>}

      {deliverable.status === 'pending_admin' && (
        <div className={styles.actions}>
          <input
            className={styles.filterSelect}
            style={{ flex: 1 }}
            placeholder="Feedback if rejecting (optional)"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={isPending}
          />
          <Button variant="secondary" size="small" disabled={isPending} onClick={() =>
              confirm(
                {
                  title: 'Approve this video?',
                  message: 'The creator is emailed that their video is approved, and the campaign moves on to completion.',
                  confirmLabel: 'Approve and email them',
                },
                () => review('approved')
              )
            }>
            Approve
          </Button>
          <Button variant="danger" size="small" disabled={isPending} onClick={() =>
              confirm(
                {
                  title: 'Ask for changes on this video?',
                  message: feedback.trim()
                    ? `The creator is emailed your note ("${feedback.trim()}") and asked to send a new link.`
                    : 'The creator is emailed to send a new link. Add a note first so they know what to change.',
                  confirmLabel: 'Send back to the creator',
                  danger: true,
                },
                () => review('rejected')
              )
            }>
            Reject
          </Button>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
