'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Button from './Button';
import styles from './ConfirmDialog.module.css';

/** A real confirm dialog instead of the browser's window.confirm() — used
 *  wherever an action needs an explicit "are you sure" with room for actual
 *  warning copy (e.g. deactivating a creator's account). Most callers go
 *  through `useConfirm` (./useConfirm.tsx).
 *
 *  Focus starts on Cancel, so a stray second Enter (say, from the search
 *  that opened it) cancels instead of confirming. Esc closes only this
 *  dialog, not a drawer or page behind it. */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger,
  isPending,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra content between the message and the buttons, e.g. a reason box. */
  children?: ReactNode;
}) {
  const cancelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.querySelector('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onCancel();
    };
    // Capture on window runs before any other Escape handler on the page.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className={styles.overlay} role="presentation" onClick={onCancel}>
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <p id="confirm-dialog-title" className={styles.title}>
          {title}
        </p>
        <p className={styles.message}>{message}</p>
        {children}
        <div className={styles.actions}>
          <div ref={cancelRef} style={{ display: 'contents' }}>
            <Button variant="ghost" size="small" onClick={onCancel} disabled={isPending}>
              {cancelLabel}
            </Button>
          </div>
          <Button variant={danger ? 'danger' : 'primary'} size="small" onClick={onConfirm} disabled={isPending}>
            {isPending ? 'Working' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
