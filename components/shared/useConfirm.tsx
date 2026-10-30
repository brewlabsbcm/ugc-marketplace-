'use client';

import { useCallback, useState, type ReactNode } from 'react';
import ConfirmDialog from './ConfirmDialog';

export interface ConfirmOptions {
  title: string;
  /** What will happen, plainly: who is told, what changes, whether it can be undone. */
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

/**
 * Every step that is a real decision — anything that emails someone,
 * changes what someone else sees, or can't easily be taken back — asks
 * first, across the admin, brand and creator portals. Plain edits (saving
 * a profile, a brief's wording) don't.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   <Button onClick={() => confirm({ title, message, confirmLabel }, doIt)}>…</Button>
 *   {confirmDialog}
 *
 * The action runs only after the user confirms; Cancel, Esc or a click
 * outside does nothing.
 */
export function useConfirm(): [(options: ConfirmOptions, action: () => void) => void, ReactNode] {
  const [pending, setPending] = useState<{ options: ConfirmOptions; action: () => void } | null>(null);

  const confirm = useCallback((options: ConfirmOptions, action: () => void) => setPending({ options, action }), []);
  const cancel = useCallback(() => setPending(null), []);
  const accept = useCallback(() => {
    const action = pending?.action;
    setPending(null);
    action?.();
  }, [pending]);

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      title={pending?.options.title ?? ''}
      message={pending?.options.message ?? ''}
      confirmLabel={pending?.options.confirmLabel}
      danger={pending?.options.danger}
      onConfirm={accept}
      onCancel={cancel}
    />
  );

  return [confirm, dialog];
}
