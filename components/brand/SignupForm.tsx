'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { Mail } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { brandSignUp } from '@/app/actions/brand-auth';
import type { BrandAuthResult } from '@/app/actions/brand-auth';
import styles from './brand.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Signing up' : 'Sign up'}
    </Button>
  );
}

/** No password here, on purpose — same shape as a creator's own signup
 *  (app/actions/application.ts): the account is created without one, and
 *  a recovery link is emailed to set it up afterward (app/brand/
 *  create-password). */
export default function SignupForm() {
  const [state, formAction] = useFormState<BrandAuthResult | null, FormData>(brandSignUp, null);

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField label="Company name" name="name" placeholder="Your company" required />
      <FormField label="Contact email" name="contactEmail" type="email" placeholder="you@brand.com" required />
      <FormField label="Contact phone (optional)" name="contactPhone" type="tel" />

      {state && <p className={state.ok ? styles.authNoteOk : styles.authNoteError}>{state.message}</p>}

      <SubmitButton />

      <p className={styles.authHint}>
        <Mail size={14} aria-hidden="true" />
        We&rsquo;ll email you a link to set a password — BCN reviews each brief before it goes live.
      </p>
    </form>
  );
}
