'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { adminReviewDeliverable, markVideoBrandApproved } from '@/app/actions/brief';
import type { Deliverable } from '@/lib/types';
import { safeHref } from '@/lib/safeUrl';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

const STATUS_TEXT: Record<Deliverable['status'], string> = {
  pending_admin: 'Submitted, waiting for review',
  pending_brand: 'With the brand for final approval',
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
  suggestedFeedback,
}: {
  deliverable: Deliverable | null;
  brandId: string;
  briefId: string;
  /** Fires after a successful approve/reject — lets a flat list (the
   *  action-required queue) drop the row without a full refetch. */
  onReviewed?: () => void;
  /** The brand's note when it asked for changes, ready to pass on. */
  suggestedFeedback?: string | null;
}) {
  const [feedback, setFeedback] = useState(suggestedFeedback ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  if (!deliverable) {
    return (
      <div className={`${styles.expandBody} u-mt-2`}>
        <p className={styles.muted}>Video: not submitted yet</p>
      </div>
    );
  }

  const review = (decision: 'approved' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => adminReviewDeliverable(deliverable.id, decision, feedback, brandId, briefId));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setFeedback('');
        onReviewed?.();
      }
    });
  };

  return (
    <div className="u-mt-3">
      <p className={styles.detailLabel}>
        Video (version {deliverable.revision}) · {STATUS_TEXT[deliverable.status]}
      </p>
      <p className={styles.detailValue} style={{ marginBottom: '0.4rem', overflowWrap: 'anywhere' }}>
        {safeHref(deliverable.content) ? (
          <a href={safeHref(deliverable.content)} target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
            {deliverable.content}
          </a>
        ) : (
          deliverable.content
        )}
      </p>
      {suggestedFeedback && (
        <p className={styles.journeyFeedback}>The brand asked for changes. Their note is filled in below; edit it before sending.</p>
      )}
      {error && <p className={styles.queueError}>{error}</p>}

      {deliverable.status === 'pending_brand' && !suggestedFeedback && (
        <div className={styles.actions}>
          <p className={`${styles.muted} u-m-0 u-flex-1`}>
            Waiting on the brand. It&rsquo;s in their Approvals; the creator is emailed once they approve it.
          </p>
          <Button
            variant="ghost"
            size="small"
            disabled={isPending}
            onClick={() =>
              confirm(
                {
                  title: 'Record the brand’s approval yourself?',
                  message: 'Only when the brand approved this video outside the platform (by email, or they have no login). The video is approved and the creator is emailed.',
                  confirmLabel: 'Brand approved it',
                },
                () =>
                  startTransition(async () => {
                    setError('');
                    const result = await toast.action(() => markVideoBrandApproved(deliverable.id, brandId, briefId));
                    if (!result) return;
                    if (!result.ok) setError(result.message);
                    else onReviewed?.();
                  })
              )
            }
          >
            Brand approved it elsewhere
          </Button>
        </div>
      )}

      {(deliverable.status === 'pending_admin' || (deliverable.status === 'pending_brand' && suggestedFeedback)) && (
        <div className={styles.actions}>
          <input
            className={`${styles.filterSelect} u-flex-1`}
            placeholder="What to change, if asking for a reshoot"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={isPending}
          />
          {deliverable.status === 'pending_admin' && (
            <Button variant="secondary" size="small" disabled={isPending} onClick={() =>
                confirm(
                  {
                    title: 'Approve and send to the brand?',
                    message: 'It goes to the brand’s Approvals for final approval. The creator is emailed once the brand approves it.',
                    confirmLabel: 'Send to brand',
                  },
                  () => review('approved')
                )
              }>
              Approve and send to brand
            </Button>
          )}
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
            Ask for reshoot
          </Button>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
