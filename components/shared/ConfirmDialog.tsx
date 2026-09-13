'use client';

import { useEffect } from 'react';
import Button from './Button';
import styles from './ConfirmDialog.module.css';

/** A real confirm dialog instead of the browser's window.confirm() — used
 *  wherever an action needs an explicit "are you sure" with room for actual
 *  warning copy (e.g. deactivating a creator's account). */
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
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
        <div className={styles.actions}>
          <Button variant="ghost" size="small" onClick={onCancel} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="small" onClick={onConfirm} disabled={isPending}>
            {isPending ? 'Working' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
