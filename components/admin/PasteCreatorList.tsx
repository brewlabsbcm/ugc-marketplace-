'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { addManyToShortlist } from '@/app/actions/brief';
import { matchCreatorList, type ListMatch } from '@/app/actions/tracker';
import styles from './admin.module.css';

/**
 * A whole roster at once: paste a column from a sheet (Instagram handles,
 * profile links or full names, one per line), see who matched an approved
 * creator, and add them all with one confirmation. Anyone not found is
 * listed, so they can be added to the creator database first.
 */
export default function PasteCreatorList({ briefId, brandId }: { briefId: string; brandId: string }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<ListMatch[] | null>(null);
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);

  const toAdd = (matches ?? []).filter((m) => m.creatorId && !m.onBrief);
  const missing = (matches ?? []).filter((m) => !m.creatorId);
  const already = (matches ?? []).filter((m) => m.onBrief);

  const find = () =>
    startTransition(async () => {
      setNote(null);
      const result = await matchCreatorList(briefId, text);
      setMatches(result.ok ? result.matches : null);
      if (!result.ok) setNote(result);
    });

  const add = () =>
    confirm(
      {
        title: `Add ${toAdd.length} creator${toAdd.length === 1 ? '' : 's'} to this campaign?`,
        message: `${toAdd.map((m) => m.name).join(', ')}. Each one with an email is told they're on it, and each gets a row on the Creators tab.`,
        confirmLabel: `Add ${toAdd.length}`,
      },
      () =>
        startTransition(async () => {
          const ids = [...new Set(toAdd.map((m) => m.creatorId!))];
          const result = await addManyToShortlist(briefId, brandId, ids);
          setNote(result);
          if (result.ok) {
            setText('');
            setMatches(null);
            router.refresh();
          }
        })
    );

  return (
    <div className={styles.card}>
      {confirmDialog}
      <p className={styles.cardTitle}>Paste a list</p>
      <p className={styles.muted} style={{ marginBottom: '0.8rem' }}>
        Copy a column of Instagram handles, profile links or full names from a sheet, one per line.
      </p>
      <textarea
        className={styles.textarea}
        rows={5}
        placeholder={'@creatorhandle\nhttps://www.instagram.com/another/\nFull Name'}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMatches(null);
        }}
        aria-label="Creators to add, one per line"
      />
      <span className={styles.ctaGroup} style={{ marginTop: '0.6rem' }}>
        <Button variant="secondary" size="small" disabled={isPending || !text.trim()} onClick={find}>
          {isPending && !matches ? 'Looking' : 'Find them'}
        </Button>
        {toAdd.length > 0 && (
          <Button variant="primary" size="small" disabled={isPending} onClick={add}>
            Add {toAdd.length} to this campaign
          </Button>
        )}
      </span>

      {matches && (
        <div className={styles.pasteResults}>
          {toAdd.length > 0 && (
            <p>
              <strong>Found ({toAdd.length}):</strong> {toAdd.map((m) => m.name).join(', ')}
            </p>
          )}
          {already.length > 0 && (
            <p className={styles.muted}>
              Already on it ({already.length}): {already.map((m) => m.name).join(', ')}
            </p>
          )}
          {missing.length > 0 && (
            <p className={styles.queueError}>
              Not found ({missing.length}): {missing.map((m) => m.line).join(', ')}. Add them under Creators first, or check
              the spelling.
            </p>
          )}
        </div>
      )}
      {note && <p className={note.ok ? styles.authNoteOk : styles.queueError}>{note.message}</p>}
    </div>
  );
}
