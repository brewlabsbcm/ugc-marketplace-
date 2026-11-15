'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { adminReviewDeliverable } from '@/app/actions/brief';
import { addBcnVideoComment, listVideoComments } from '@/app/actions/video-comments';
import type { Deliverable, VideoComment } from '@/lib/types';
import { safeHref } from '@/lib/safeUrl';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

const STATUS_TEXT: Record<Deliverable['status'], string> = {
  pending_admin: 'Submitted, waiting for review',
  // The old flow sent approved videos to the brand. BCN's approval is final now: approve it here to finish it.
  pending_brand: 'Left with the brand by the old flow',
  approved: 'Approved',
  rejected: 'Sent back to the creator',
};

/**
 * Video only — the only deliverable admin still reviews (see migration
 * 0016; the script is admin-authored via ScriptShare, nothing to review).
 *
 * BCN's approval is final (16 Nov 2026): Approve finishes the video and
 * emails the creator. The brand sees a video as soon as it's submitted and
 * can comment; those comments show here, with a reply and a one-tap way to
 * pass one on to the creator as the reason for a reshoot.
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
  const [reply, setReply] = useState('');
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const id = deliverable?.id;

  const load = useCallback(async () => {
    if (id) setComments(await listVideoComments(id));
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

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

  const sendReply = () =>
    startTransition(async () => {
      const result = await toast.action(() => addBcnVideoComment(deliverable.id, reply));
      if (result?.ok) {
        setReply('');
        await load();
      }
    });

  const canDecide = deliverable.status === 'pending_admin' || deliverable.status === 'pending_brand';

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
      {suggestedFeedback && <p className={styles.journeyFeedback}>The brand asked for changes. Their note is filled in below; edit it before sending.</p>}

      {comments.length > 0 && (
        <div className={styles.expandBody} style={{ marginBottom: 'var(--space-3)' }}>
          <p className={styles.detailLabel}>Comments from the brand</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--space-2)' }}>
            {comments.map((c) => (
              <li key={c.id}>
                <span className={styles.detailValue}>
                  <b>{c.author === 'bcn' ? 'BCN' : c.author_name}</b> · {formatDate(c.created_at)}
                </span>
                <span className={styles.muted} style={{ display: 'block', overflowWrap: 'anywhere' }}>
                  {c.body}{' '}
                  {c.author === 'brand' && canDecide && (
                    <button type="button" className={styles.linkButton} onClick={() => setFeedback(c.body)}>
                      Use as the reshoot note
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.actions}>
        <input
          className={`${styles.filterSelect} u-flex-1`}
          placeholder="Reply to the brand, if you like"
          value={reply}
          maxLength={1000}
          onChange={(e) => setReply(e.target.value)}
          disabled={isPending}
        />
        <Button variant="ghost" size="small" disabled={isPending || !reply.trim()} onClick={sendReply}>
          Reply
        </Button>
      </div>

      {error && <p className={styles.queueError}>{error}</p>}

      {canDecide && (
        <div className={styles.actions}>
          <input
            className={`${styles.filterSelect} u-flex-1`}
            placeholder="What to change, if asking for a reshoot"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={isPending}
          />
          <Button
            variant="secondary"
            size="small"
            disabled={isPending}
            onClick={() =>
              confirm(
                {
                  title: 'Approve this video?',
                  message: 'It’s approved straight away and the creator is emailed. It counts toward their invoice. The brand has already seen it and can still comment.',
                  confirmLabel: 'Approve',
                },
                () => review('approved')
              )
            }
          >
            Approve
          </Button>
          <Button
            variant="danger"
            size="small"
            disabled={isPending}
            onClick={() =>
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
            }
          >
            Ask for reshoot
          </Button>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
