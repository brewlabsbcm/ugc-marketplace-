'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Mail } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import PhoneField from '@/components/shared/PhoneField';
import Button from '@/components/shared/Button';
import { brandSignUp } from '@/app/actions/brand-auth';
import type { BrandAuthResult } from '@/app/actions/brand-auth';
import styles from './brand.module.css';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" block arrow disabled={pending}>
      {pending ? 'Sending' : 'Create account'}
    </Button>
  );
}

/** No password here, on purpose — same shape as a creator's own signup
 *  (app/actions/application.ts): the account is created without one, and
 *  a recovery link is emailed to set it up afterward (app/brand/
 *  create-password). */
export default function SignupForm() {
  const [state, formAction] = useActionState<BrandAuthResult | null, FormData>(brandSignUp, null);
  // Controlled, so a failed submit doesn't clear what was typed (React 19
  // resets uncontrolled fields after every form action).
  const [companyName, setCompanyName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  if (state?.ok) {
    return (
      <div className={styles.authDone} role="status">
        <span className={styles.authDoneIcon} aria-hidden="true">
          <Mail size={20} />
        </span>
        <p className={styles.authDoneTitle}>Thanks, {companyName.trim() || 'we have it'}.</p>
        <p>{state.message}</p>
        <p className={styles.authHint}>Check {contactEmail || 'your inbox'}, including spam, over the next day or two.</p>
      </div>
    );
  }

  return (
    <form action={formAction} className={styles.authForm}>
      <FormField
        label="Company name"
        name="name"
        autoComplete="organization"
        required
        value={companyName}
        onChange={(e) => setCompanyName(e.target.value)}
      />
      <FormField
        label="Work email"
        name="contactEmail"
        type="email"
        autoComplete="email"
        required
        value={contactEmail}
        onChange={(e) => setContactEmail(e.target.value)}
      />
      <PhoneField label="Phone (optional)" value={contactPhone} onChange={setContactPhone} />
      <input type="hidden" name="contactPhone" value={contactPhone} />

      {state && !state.ok && (
        <p className={styles.authNoteError} role="alert">
          {state.message}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
