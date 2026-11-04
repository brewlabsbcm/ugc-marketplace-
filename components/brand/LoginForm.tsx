'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { brandSignIn, type BrandAuthResult } from '@/app/actions/brand-auth';
import { ROUTES } from '@/lib/routes';
import styles from './brand.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Signing in' : 'Sign in'}
    </Button>
  );
}

export default function LoginForm() {
  const [state, formAction] = useActionState<BrandAuthResult | null, FormData>(brandSignIn, null);
  // Controlled, so a failed submit doesn't clear what was typed (React 19
  // resets uncontrolled fields after every form action).
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField
        label="Email"
        name="email"
        type="email"
        placeholder="you@brand.com"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      {state && <p className={state.ok ? styles.authNoteOk : styles.authNoteError}>{state.message}</p>}

      <SubmitButton />

      <p className={styles.authHint}>
        <Link href={ROUTES.brand.signup}>Don&rsquo;t have an account? Create one</Link>
      </p>
    </form>
  );
}
