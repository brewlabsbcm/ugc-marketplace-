'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from '@/components/ui/icons';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { submitDeliverable } from '@/app/actions/deliverable';
import { useConfirm } from '@/components/shared/useConfirm';
import type { Deliverable } from '@/lib/types';
import type { VideoVersion } from '@/lib/data/deliverable';
import { formatDate } from '@/lib/utils';
import styles from './creator.module.css';
import { safeHref } from '@/lib/safeUrl';
import { isStaticSlot } from '@/lib/pieces';
import { toast } from '@/lib/toast';

const STATUS_LABEL: Record<Deliverable['status'], string> = {
  pending_admin: 'Waiting on BCN review',
  pending_brand: 'Waiting on BCN review',
  approved: 'Approved',
  rejected: 'Changes requested',
};

const STATUS_TONE: Record<Deliverable['status'], 'success' | 'warning' | 'danger'> = {
  pending_admin: 'warning',
  pending_brand: 'warning',
  approved: 'success',
  rejected: 'danger',
};

/** One video or static the creator owes, sent and reviewed on its own. The
 *  creator never submits a script (see ScriptView). */
export default function DeliverableSection({
  briefId,
  deliverable,
  history = [],
  locked,
  lockedMessage,
  slot = 1,
  label = 'Video',
}: {
  briefId: string;
  deliverable: Deliverable | null;
  /** Which piece this box is for (lib/pieces.ts). */
  slot?: number;
  /** "Video", or "Video 2" when there are several. */
  label?: string;
  /** Every version sent so far and BCN's answer on each (migration 0043). */
  history?: VideoVersion[];
  locked?: boolean;
  lockedMessage?: string;
}) {
  const [content, setContent] = useState(deliverable?.status === 'rejected' ? deliverable.content : '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const router = useRouter();

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => submitDeliverable(briefId, content, slot));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        if (deliverable?.status !== 'rejected') setContent('');
        // The page above (stage, next step) has to move on too.
        router.refresh();
      }
    });
  };

  if (locked) {
    return (
      <div className={styles.deliverableBlock}>
        <div className={styles.deliverableHead}>
          <span className={styles.groupLabel}>
            <Lock size={13} aria-hidden="true" />
            {label}
          </span>
        </div>
        <p className={styles.groupHint}>{lockedMessage}</p>
      </div>
    );
  }

  const needsInput = !deliverable || deliverable.status === 'rejected';

  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          {label}
        </span>
        {deliverable && (
          <StatusPill status={deliverable.status} tone={STATUS_TONE[deliverable.status]} label={STATUS_LABEL[deliverable.status]} />
        )}
      </div>

      {deliverable?.status === 'rejected' && (
        <p className={styles.feedbackBox}>
          {(deliverable.paid_revisions ?? 0) > 0 ? 'BCN asked for one more change, and pays for it' : 'BCN asked for changes'}
          {deliverable.feedback ? `: ${deliverable.feedback}` : '.'}
        </p>
      )}

      {deliverable && !needsInput && <p className={styles.contentBox}>{deliverable.content}</p>}

      {needsInput && (
        <div className={styles.textareaField}>
          <textarea
            className={styles.textarea}
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isStaticSlot(slot) ? 'Paste a link to the image (Drive or similar)' : 'Paste a link to the video (Drive, or YouTube unlisted)'}
            disabled={isPending}
          />
          {error && <span className={styles.fieldError}>{error}</span>}
          <Button
            variant="primary"
            size="small"
            disabled={isPending || !content.trim()}
            onClick={() =>
              confirm(
                {
                  title: deliverable ? `Send the new ${label}?` : `Send ${label} to BCN?`,
                  message: 'Check that anyone with the link can open it.',
                  confirmLabel: 'Send to BCN',
                },
                submit
              )
            }
          >
            {isPending ? 'Sending' : deliverable ? 'Send new link' : 'Send to BCN'}
          </Button>
        </div>
      )}

      {history.length > 1 && (
        <details className={styles.history}>
          <summary>Your versions ({history.length})</summary>
          <ol>
            {[...history].reverse().map((v) => (
              <li key={v.revision}>
                <span className={styles.historyHead}>
                  Version {v.revision} · sent {formatDate(v.submittedAt)} ·{' '}
                  {STATUS_LABEL[v.status as Deliverable['status']] ?? v.status}
                </span>
                <a href={safeHref(v.content)} target="_blank" rel="noopener noreferrer" className={styles.contentLink}>
                  {v.content.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
                {v.feedback && <p className={styles.historyFeedback}>BCN: &ldquo;{v.feedback}&rdquo;</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
      {confirmDialog}
    </div>
  );
}
