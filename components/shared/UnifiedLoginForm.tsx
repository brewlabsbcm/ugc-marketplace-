'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { unifiedSignIn } from '@/app/actions/unified-auth';
import type { ActionResult } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';
import styles from './UnifiedLoginForm.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Signing in' : 'Log in'}
    </Button>
  );
}

/** One login for creators, brands, and admins — which dashboard it lands on
 *  is decided server-side (see app/actions/unified-auth.ts) by whichever
 *  account the email/password actually belongs to, not by anything picked
 *  here. Creator/brand/admin each keep their own dedicated login route too
 *  (nothing removed), this is just the one entry point the landing page
 *  links to so nobody needs to know which URL they're supposed to use. */
export default function UnifiedLoginForm() {
  const [state, formAction] = useFormState<ActionResult | null, FormData>(unifiedSignIn, null);

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField label="Email" name="email" type="email" placeholder="you@email.com" required />
      <FormField label="Password" name="password" type="password" required />

      {state && <p className={state.ok ? styles.authNoteOk : styles.authNoteError}>{state.message}</p>}

      <SubmitButton />

      <p className={styles.authHint}>
        <Link href={ROUTES.creator.forgotPassword}>Forgot password?</Link>
      </p>
    </form>
  );
}
