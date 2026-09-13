'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { loginWithPassword } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';
import styles from './creator.module.css';

/** Email + password, the same shape as any normal app login (see the
 *  2026-09-14 correction in DECISIONS.md — creators used to have no
 *  password and had to request a fresh magic link every time). */
export default function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError ?? '');
  const [isPending, startTransition] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    startTransition(async () => {
      const result = await loginWithPassword(email, password);
      if (!result.ok) setError(result.message);
      else router.push(ROUTES.creator.dashboard);
    });
  };

  return (
    <form className={styles.authForm} onSubmit={submit}>
      <FormField
        label="Email"
        type="email"
        placeholder="you@email.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={isPending}
        required
      />
      <FormField
        label="Password"
        type="password"
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={isPending}
        required
      />

      {error && <p className={styles.authNoteError}>{error}</p>}

      <Button type="submit" variant="primary" block arrow disabled={isPending}>
        {isPending ? 'Signing in' : 'Log in'}
      </Button>

      <p className={styles.authHint}>
        <Link href={ROUTES.creator.forgotPassword}>Forgot password?</Link>
      </p>
    </form>
  );
}
