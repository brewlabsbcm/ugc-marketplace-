'use client';

import { useState, useTransition } from 'react';
import { Video, Lock } from 'lucide-react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { submitDeliverable } from '@/app/actions/deliverable';
import type { Deliverable } from '@/lib/types';
import styles from './creator.module.css';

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

/** Video only now — the creator never submits a script (see ScriptView and
 *  migration 0016). */
export default function DeliverableSection({
  briefId,
  deliverable,
  locked,
  lockedMessage,
}: {
  briefId: string;
  deliverable: Deliverable | null;
  locked?: boolean;
  lockedMessage?: string;
}) {
  const [content, setContent] = useState(deliverable?.status === 'rejected' ? deliverable.content : '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await submitDeliverable(briefId, content);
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
            Video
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
          Video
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
            placeholder="Paste your video link (Drive, YouTube unlisted, wherever it lives) — link only, not the video file."
            disabled={isPending}
          />
          {error && <span className={styles.fieldError}>{error}</span>}
          <Button variant="secondary" size="small" disabled={isPending || !content.trim()} onClick={submit}>
            {isPending ? 'Sending' : deliverable ? 'Resubmit' : 'Submit'}
          </Button>
        </div>
      )}
    </div>
  );
}
