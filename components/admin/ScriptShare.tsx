'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { shareScript } from '@/app/actions/brief';
import type { Deliverable } from '@/lib/types';
import styles from './admin.module.css';

/** Admin writes/updates the script a creator will shoot against — the
 *  creator only ever reads this (see ScriptView and migration 0016). */
export default function ScriptShare({
  script,
  creatorId,
  brandId,
  briefId,
}: {
  script: Deliverable | null;
  creatorId: string;
  brandId: string;
  briefId: string;
}) {
  const [content, setContent] = useState(script?.content ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await shareScript(briefId, creatorId, content, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      <textarea
        className={styles.textarea}
        rows={2}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Paste a link to the script (Google Doc, Notion, Drive — link only, not the script text itself)."
        disabled={isPending}
      />
      {error && <p className={styles.queueError}>{error}</p>}
      <Button variant="secondary" size="small" disabled={isPending || !content.trim()}
        onClick={() =>
          confirm(
            script
              ? {
                  title: 'Update the script?',
                  message: 'The creator sees the new link in place of the old one on their campaign.',
                  confirmLabel: 'Update script',
                }
              : {
                  title: 'Share the script with the creator?',
                  message: 'The creator is emailed that their script is ready and can start shooting.',
                  confirmLabel: 'Share and email them',
                },
            submit
          )
        }
      >
        {isPending ? 'Saving' : script ? 'Update script' : 'Share script'}
      </Button>
      {confirmDialog}
    </>
  );
}
