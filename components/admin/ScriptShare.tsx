'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import DocPreview from '@/components/shared/DocPreview';
import { shareScript } from '@/app/actions/brief';
import type { Deliverable } from '@/lib/types';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

/** Admin writes/updates the script a creator will shoot against — the
 *  creator only ever reads this (see ScriptView and migration 0016). The
 *  link can be previewed here before it's shared, as the creator will see it. */
export default function ScriptShare({
  script,
  creatorId,
  brandId,
  briefId,
  slot = 1,
}: {
  script: Deliverable | null;
  /** Which video it's for (migration 0050); Video 1's covers the rest. */
  slot?: number;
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
      const result = await toast.action(() => shareScript(briefId, creatorId, content, brandId, slot));
      if (!result) return;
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
        placeholder="Paste a link to the script (Google Doc, Notion or Drive). A link only, not the script text.."
        disabled={isPending}
      />
      {content.trim() && (
        <DocPreview
          content={content}
          hint="This is what the creator sees. If it asks you to sign in or request access, share the Doc as “anyone with the link can view”."
        />
      )}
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
