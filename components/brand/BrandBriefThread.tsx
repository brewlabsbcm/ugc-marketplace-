'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { sendBriefMessageAsBrand } from '@/app/actions/brand-portal';
import type { BriefMessage } from '@/lib/data/operations';
import { cx, formatDate } from '@/lib/utils';
import styles from './brand.module.css';
import { toast } from '@/lib/toast';

/** The brand's side of the brief's thread with BCN: questions BCN asked
 *  before taking the brief on, a decline reason, anything after. Replies
 *  go to the BCN team by email and to their Inbox. */
export default function BrandBriefThread({ briefId, messages }: { briefId: string; messages: BriefMessage[] }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const send = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => sendBriefMessageAsBrand(briefId, draft));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setDraft('');
        router.refresh(); // show the message that was just sent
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
        className={`${styles.textarea} u-mt-3`}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Write to BCN"
        disabled={isPending}
        aria-label="Message to BCN"
      />
      {error && <p className={styles.authNoteError}>{error}</p>}
      <div className={`${styles.actions} u-mt-2`}>
        <Button variant="primary" size="small" disabled={isPending || !draft.trim()} onClick={send}>
          {isPending ? 'Sending' : 'Send to BCN'}
        </Button>
      </div>
    </>
  );
}
