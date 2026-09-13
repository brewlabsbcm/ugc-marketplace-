'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { setCreatorPassword } from '@/app/actions/creator-settings';
import { ROUTES } from '@/lib/routes';
import styles from './creator.module.css';

/** Shared by the two forced/standalone password screens — first-time
 *  creation right after signup, and a forgot-password reset. Both are the
 *  same operation (setCreatorPassword) with different copy around them. */
export default function PasswordForm({ submitLabel }: { submitLabel: string }) {
  const router = useRouter();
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
      const result = await setCreatorPassword(password);
      if (!result.ok) setError(result.message);
      else router.push(ROUTES.creator.dashboard);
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
