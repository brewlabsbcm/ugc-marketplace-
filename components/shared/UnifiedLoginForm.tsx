'use client';

import Link from 'next/link';
import { ArrowRight } from '@/components/ui/icons';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import FormField from '@/components/shared/FormField';
import { unifiedSignIn } from '@/app/actions/unified-auth';
import type { ActionResult } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';
import styles from './UnifiedLoginForm.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.submit} disabled={pending}>
      {pending ? 'Logging in' : 'Log in'} <ArrowRight size={16} aria-hidden="true" />
    </button>
  );
}

/** The one login for creators, brands and admins. Which portal it opens is
 *  decided on the server (app/actions/unified-auth.ts) by the account the
 *  email belongs to. `next` returns the person to the page they were sent
 *  here from, when it belongs to their portal. */
export default function UnifiedLoginForm({
  next,
  notice,
}: {
  next?: string;
  notice?: { tone: 'info' | 'error'; text: string };
}) {
  const [state, formAction] = useActionState<ActionResult | null, FormData>(unifiedSignIn, null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <form action={formAction} className={styles.authForm}>
      {next && <input type="hidden" name="next" value={next} />}
      {notice && !state && (
        <p role={notice.tone === 'error' ? 'alert' : 'status'} className={notice.tone === 'error' ? styles.authNoteError : styles.authNoteInfo}>
          {notice.text}
        </p>
      )}
      {/* Controlled, so they keep their values when the form asks for the
          emailed code on a second submit. */}
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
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

      {state && (
        <p role={state.ok || state.codeSent ? 'status' : 'alert'} className={state.ok || state.codeSent ? styles.authNoteOk : styles.authNoteError}>
          {state.message}
        </p>
      )}

      <SubmitButton />
      {state?.needsCode && (
        <button type="submit" name="resend" value="1" formNoValidate className={styles.resendCode}>
          Send a new code
        </button>
      )}

      <p className={styles.authHint}>
        <Link href={ROUTES.forgotPassword}>Forgot password?</Link>
      </p>
    </form>
  );
}
