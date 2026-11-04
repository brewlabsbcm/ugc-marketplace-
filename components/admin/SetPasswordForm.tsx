'use client';

import { useState, useTransition } from 'react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { setStaffPassword } from '@/app/actions/staff';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function SetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!token) return <p className={styles.authNoteError}>This link is incomplete. Open it again from the email.</p>;

  if (result?.ok) {
    return (
      <div className={styles.authForm}>
        <p className={styles.authNoteOk}>{result.message}</p>
        <Button href={ROUTES.admin.login} variant="primary" block arrow>
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <form
      className={styles.authForm}
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => setResult(await setStaffPassword({ token, password, confirm })));
      }}
    >
      <FormField
        label="New password (at least 12 characters)"
        type="password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <FormField
        label="Type it again"
        type="password"
        autoComplete="new-password"
        required
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      {result && <p className={styles.authNoteError}>{result.message}</p>}
      <Button type="submit" variant="primary" block arrow disabled={isPending}>
        {isPending ? 'Saving' : 'Set password'}
      </Button>
    </form>
  );
}
