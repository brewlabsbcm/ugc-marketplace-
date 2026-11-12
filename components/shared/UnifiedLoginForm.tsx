'use client';

import Link from 'next/link';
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
      {pending ? 'Signing in' : 'Log in'} <span aria-hidden="true">→</span>
    </button>
  );
}

/** One login for creators, brands, and admins — which dashboard it lands on
 *  is decided server-side (see app/actions/unified-auth.ts) by whichever
 *  account the email/password actually belongs to, not by anything picked
 *  here. Creator/brand/admin each keep their own dedicated login route too
 *  (nothing removed), this is just the one entry point the landing page
 *  links to so nobody needs to know which URL they're supposed to use. */
export default function UnifiedLoginForm() {
  const [state, formAction] = useActionState<ActionResult | null, FormData>(unifiedSignIn, null);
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
        placeholder="you@email.com"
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
        <Link href={ROUTES.creator.forgotPassword}>Forgot password?</Link>
      </p>
    </form>
  );
}
