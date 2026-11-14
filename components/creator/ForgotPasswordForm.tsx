'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { sendPasswordResetLink, type ActionResult } from '@/app/actions/auth';
import styles from './creator.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Sending' : 'Send reset link'}
    </Button>
  );
}

/** For creators and brands. The email is controlled, so it stays in the
 *  field after a failed send. */
export default function ForgotPasswordForm() {
  const [state, formAction] = useActionState<ActionResult | null, FormData>(sendPasswordResetLink, null);
  const [email, setEmail] = useState('');

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      {state && (
        <p role={state.ok ? 'status' : 'alert'} className={state.ok ? styles.authNoteOk : styles.authNoteError}>
          {state.message}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
