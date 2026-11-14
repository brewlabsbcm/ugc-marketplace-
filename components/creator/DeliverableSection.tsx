'use client';

import { useState, useTransition } from 'react';
import { Video, Lock } from 'lucide-react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { submitDeliverable } from '@/app/actions/deliverable';
import { useConfirm } from '@/components/shared/useConfirm';
import type { Deliverable } from '@/lib/types';
import type { VideoVersion } from '@/lib/data/deliverable';
import { formatDate } from '@/lib/utils';
import styles from './creator.module.css';
import { safeHref } from '@/lib/safeUrl';
import { toast } from '@/lib/toast';

const STATUS_LABEL: Record<Deliverable['status'], string> = {
  pending_admin: 'Waiting on BCN review',
  pending_brand: 'With the brand for approval',
  approved: 'Approved',
  rejected: 'Changes requested',
};

const STATUS_TONE: Record<Deliverable['status'], 'success' | 'warning' | 'danger'> = {
  pending_admin: 'warning',
  pending_brand: 'warning',
  approved: 'success',
  rejected: 'danger',
};

/** Video only now — the creator never submits a script (see ScriptView and
 *  migration 0016). One of these per video when a campaign asks for
 *  several (Video 1, Video 2; migration 0050), each sent and reviewed on
 *  its own. */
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
  /** Which of their videos this box is for. */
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

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => submitDeliverable(briefId, content, slot));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else if (deliverable?.status !== 'rejected') setContent('');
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
          <Video size={14} aria-hidden="true" />
          {label}
        </span>
        {deliverable && (
          <StatusPill status={deliverable.status} tone={STATUS_TONE[deliverable.status]} label={STATUS_LABEL[deliverable.status]} />
        )}
      </div>

      {deliverable?.status === 'rejected' && (
        <p className={styles.feedbackBox}>
          BCN asked for changes{deliverable.feedback ? `: ${deliverable.feedback}` : '.'}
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
            placeholder="Paste your video link (Drive, unlisted YouTube or similar). A link only, not the file."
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
                  title: deliverable ? 'Send your new video link?' : 'Submit your video link?',
                  message:
                    'BCN reviews the video at this link. Check it opens for anyone with the link (Drive sharing on, or YouTube unlisted) before you send.',
                  confirmLabel: 'Send to BCN',
                },
                submit
              )
            }
          >
            {isPending ? 'Sending' : deliverable ? 'Send new video link' : 'Submit video link'}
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
