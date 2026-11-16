'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from './Button';
import { toast } from '@/lib/toast';
import { cx, formatDateTime } from '@/lib/utils';
import styles from './MessageThread.module.css';

export interface ThreadMessage {
  id: string;
  mine: boolean;
  who: string;
  body: string;
  at: string;
}

/**
 * A short conversation and a reply box. The draft stays in the box if the
 * send fails, and every send is confirmed with a toast.
 */
export default function MessageThread({
  messages,
  onSend,
  placeholder,
  sendLabel,
  emptyText,
  unavailable,
}: {
  messages: ThreadMessage[];
  onSend: (body: string) => Promise<{ ok: boolean; message: string }>;
  placeholder: string;
  sendLabel: string;
  emptyText: string;
  unavailable?: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [isPending, startTransition] = useTransition();

  if (unavailable) return <p className={styles.empty}>{unavailable}</p>;

  const send = () => {
    const body = draft;
    startTransition(async () => {
      const result = await toast.action(() => onSend(body));
      if (result?.ok) {
        setDraft('');
        router.refresh(); // show the message that was just sent
      }
    });
  };

  return (
    <div className={styles.wrap}>
      {messages.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ol className={styles.thread}>
          {messages.map((m) => (
            <li key={m.id} className={cx(styles.message, m.mine && styles.mine)}>
              <span className={styles.meta}>
                {m.who} · {formatDateTime(m.at)}
              </span>
              <p className={styles.body}>{m.body}</p>
            </li>
          ))}
        </ol>
      )}
      <label className={styles.compose}>
        <span className={styles.srOnly}>{placeholder}</span>
        <textarea
          className={styles.textarea}
          rows={2}
          value={draft}
          maxLength={4000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && draft.trim() && !isPending) send();
          }}
          placeholder={placeholder}
        />
      </label>
      <div className={styles.actions}>
        <Button size="small" onClick={send} disabled={isPending || !draft.trim()}>
          {isPending ? 'Sending' : sendLabel}
        </Button>
      </div>
    </div>
  );
}
