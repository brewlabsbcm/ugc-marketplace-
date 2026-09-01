'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { Lock } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { brandSignIn, type BrandAuthResult } from '@/app/actions/brand-auth';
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
  const [state, formAction] = useFormState<BrandAuthResult | null, FormData>(brandSignIn, null);

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField label="Email" name="email" type="email" placeholder="you@brand.com" required />
      <FormField label="Password" name="password" type="password" required />

      {state && <p className={state.ok ? styles.authNoteOk : styles.authNoteError}>{state.message}</p>}

      <SubmitButton />

      <p className={styles.authHint}>
        <Lock size={14} aria-hidden="true" />
        Don&rsquo;t have a login? Ask BCM to set one up.
      </p>
    </form>
  );
}
