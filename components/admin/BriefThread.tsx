'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { sendBriefMessage } from '@/app/actions/brief';
import type { BriefMessage } from '@/lib/data/operations';
import { cx, formatDate } from '@/lib/utils';
import styles from './admin.module.css';

/**
 * BCN and the brand talking about one brief: a question before accepting
 * it, a decline reason, anything after. The brand is emailed each message
 * and replies from the brief in their portal; their replies come up in
 * the Inbox.
 */
export default function BriefThread({
  briefId,
  brandId,
  brandName,
  messages,
}: {
  briefId: string;
  brandId: string;
  brandName: string;
  messages: BriefMessage[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const send = () => {
    setError('');
    setNotice('');
    startTransition(async () => {
      const result = await sendBriefMessage(briefId, brandId, draft);
      if (!result.ok) setError(result.message);
      else {
        setDraft('');
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Messages with {brandName}</p>
      {messages.length === 0 ? (
        <p className={styles.muted}>
          No messages yet. Ask {brandName} anything about this brief before you accept or publish it.
        </p>
      ) : (
        <ol className={styles.thread}>
          {messages.map((m) => (
            <li key={m.id} className={cx(styles.threadMessage, m.author === 'bcn' && styles.threadMine)}>
              <span className={styles.threadMeta}>
                {m.author === 'bcn' ? `BCN${m.authorEmail ? ` (${m.authorEmail.split('@')[0]})` : ''}` : brandName} ·{' '}
                {formatDate(m.at)}
              </span>
              <p>{m.body}</p>
            </li>
          ))}
        </ol>
      )}

      <textarea
        className={styles.textarea}
        rows={3}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={`Write to ${brandName}. They're emailed and can reply from their portal.`}
        disabled={isPending}
        style={{ marginTop: '1rem' }}
      />
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}
      <div className={styles.actions} style={{ marginTop: '0.6rem' }}>
        <Button
          variant="primary"
          size="small"
          disabled={isPending || !draft.trim()}
          onClick={() =>
            confirm(
              {
                title: `Send this to ${brandName}?`,
                message: `${brandName} is emailed your message and can reply from the brief in their portal.`,
                confirmLabel: 'Send and email them',
              },
              send
            )
          }
        >
          {isPending ? 'Sending' : 'Send message'}
        </Button>
      </div>
      {confirmDialog}
    </div>
  );
}
