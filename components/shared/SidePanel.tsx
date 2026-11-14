'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './SidePanel.module.css';

/**
 * A panel that slides in from the right (full screen on a phone), on the
 * browser's own modal dialog: focus stays inside, Escape closes it, the page
 * behind can't be clicked. The top always has a way back, named for where it
 * goes ("Back to Night serum unboxing"). Actions sit in `footer`, fixed at
 * the bottom.
 */
export default function SidePanel({
  open,
  onClose,
  backLabel,
  aside,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  backLabel: string;
  /** Small text on the right of the back row, e.g. "Answer by 16 Nov". */
  aside?: ReactNode;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.panel}
      onClose={onClose}
      onClick={(e) => {
        // A click on the dimmed backdrop (the dialog element itself) closes it.
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={styles.inner}>
        <div className={styles.nav}>
          <button type="button" className={styles.back} onClick={onClose}>
            <span aria-hidden="true">←</span> {backLabel}
          </button>
          {aside && <span className={styles.aside}>{aside}</span>}
        </div>
        <div className={styles.head}>{title}</div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.foot}>{footer}</div>}
      </div>
    </dialog>
  );
}
