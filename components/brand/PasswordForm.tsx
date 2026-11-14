'use client';

import { useState, useTransition, type FormEvent } from 'react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { setBrandPassword } from '@/app/actions/brand-auth';
import styles from './brand.module.css';

/** The mandatory first-time password setup right after self-serve signup —
 *  same shape as components/creator/PasswordForm.tsx, kept as its own
 *  small copy per this codebase's per-role convention rather than a
 *  shared component. */
export default function PasswordForm({ submitLabel = 'Create password' }: { submitLabel?: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('At least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');

    startTransition(async () => {
      const result = await setBrandPassword(password);
      // setBrandPassword redirects itself on success (it's a server action
      // ending in redirect()); an error is the only outcome that ever
      // reaches this branch.
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <form className={styles.authForm} onSubmit={submit}>
      <FormField
        label="New password"
        type="password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={isPending}
        required
      />
      <FormField
        label="Confirm password"
        type="password"
        placeholder="Type it again"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        disabled={isPending}
        required
      />

      {error && <p className={styles.authNoteError}>{error}</p>}

      <Button type="submit" variant="primary" block arrow disabled={isPending}>
        {isPending ? 'Saving' : submitLabel}
      </Button>
    </form>
  );
}
