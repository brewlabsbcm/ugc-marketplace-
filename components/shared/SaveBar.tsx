'use client';

import Button from './Button';
import styles from './SaveBar.module.css';

/**
 * Sticks to the bottom of a long form once something has changed, so Save
 * is always in reach without scrolling to the end. `onReset` puts the form
 * back to what was last saved.
 */
export default function SaveBar({
  dirty,
  pending,
  onReset,
  saveLabel = 'Save changes',
  form,
}: {
  dirty: boolean;
  pending: boolean;
  onReset?: () => void;
  saveLabel?: string;
  /** The id of the form to submit, when the bar is outside it. */
  form?: string;
}) {
  if (!dirty && !pending) return null;
  return (
    <div className={styles.bar} role="region" aria-label="Unsaved changes">
      <p className={styles.text}>{pending ? 'Saving your changes' : 'You have unsaved changes'}</p>
      <div className={styles.actions}>
        {onReset && (
          <Button variant="ghost" size="small" onClick={onReset} disabled={pending}>
            Discard
          </Button>
        )}
        <SubmitButton form={form} pending={pending} label={saveLabel} />
      </div>
    </div>
  );
}

function SubmitButton({ form, pending, label }: { form?: string; pending: boolean; label: string }) {
  return (
    <button type="submit" form={form} className={styles.save} disabled={pending}>
      {pending ? 'Saving' : label}
    </button>
  );
}
