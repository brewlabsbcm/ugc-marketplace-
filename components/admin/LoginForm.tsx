'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Lock } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { adminSignIn } from '@/app/actions/admin-auth';
import type { ActionResult } from '@/app/actions/auth';
import styles from './admin.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Signing in' : 'Sign in'}
    </Button>
  );
}

export default function LoginForm() {
  const [state, formAction] = useActionState<ActionResult | null, FormData>(adminSignIn, null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <form action={formAction} className={styles.authForm}>
      {/* Controlled, so they keep their values when the form asks for the
          emailed code on a second submit. */}
      <FormField
        label="Email"
        name="email"
        type="email"
        placeholder="you@blackcoffee.media"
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

      {state?.needsCode && (
        <FormField
          label="Code from your email"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123 456"
          maxLength={7}
          autoFocus
          required
        />
      )}

      {state && <p className={state.ok || state.codeSent ? styles.authNoteOk : styles.authNoteError}>{state.message}</p>}

      <SubmitButton />
      {state?.needsCode && (
        <button type="submit" name="resend" value="1" formNoValidate className={styles.resendCode}>
          Send a new code
        </button>
      )}

      <p className={styles.authHint}>
        <Lock size={14} aria-hidden="true" />
        Internal use. Restricted to two authorized addresses.
      </p>
    </form>
  );
}
