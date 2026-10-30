'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { sendBriefMessageAsBrand } from '@/app/actions/brand-portal';
import type { BriefMessage } from '@/lib/data/operations';
import { cx, formatDate } from '@/lib/utils';
import styles from './brand.module.css';

/** The brand's side of the brief's thread with BCN: questions BCN asked
 *  before taking the brief on, a decline reason, anything after. Replies
 *  go to the BCN team by email and to their Inbox. */
export default function BrandBriefThread({ briefId, messages }: { briefId: string; messages: BriefMessage[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const send = () => {
    setError('');
    startTransition(async () => {
      const result = await sendBriefMessageAsBrand(briefId, draft);
      if (!result.ok) setError(result.message);
      else {
        setDraft('');
        router.refresh();
      }
    });
  };

  return (
    <>
      {messages.length === 0 ? (
        <p className={styles.meta}>No messages yet. Questions about this brief? Write to BCN here.</p>
      ) : (
        <ol className={styles.thread}>
          {messages.map((m) => (
            <li key={m.id} className={cx(styles.threadMessage, m.author === 'brand' && styles.threadMine)}>
              <span className={styles.threadMeta}>
                {m.author === 'bcn' ? 'BCN' : 'You'} · {formatDate(m.at)}
              </span>
              <p>{m.body}</p>
            </li>
          ))}
        </ol>
      )}
      <textarea
        className={styles.textarea}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Write to BCN"
        disabled={isPending}
        style={{ marginTop: '0.8rem' }}
        aria-label="Message to BCN"
      />
      {error && <p className={styles.authNoteError}>{error}</p>}
      <div className={styles.actions} style={{ marginTop: '0.5rem' }}>
        <Button variant="primary" size="small" disabled={isPending || !draft.trim()} onClick={send}>
          {isPending ? 'Sending' : 'Send to BCN'}
        </Button>
      </div>
    </>
  );
}
