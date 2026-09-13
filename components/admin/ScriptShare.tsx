'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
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

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await shareScript(briefId, creatorId, content, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Script</p>
      <textarea
        className={styles.textarea}
        rows={6}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Write or paste the script to share with this creator."
        disabled={isPending}
      />
      {error && <p className={styles.queueError}>{error}</p>}
      <Button variant="secondary" size="small" disabled={isPending || !content.trim()} onClick={submit}>
        {isPending ? 'Saving' : script ? 'Update script' : 'Share script'}
      </Button>
    </div>
  );
}
