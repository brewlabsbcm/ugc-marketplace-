'use client';

import { useState, useTransition } from 'react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { toast } from '@/lib/toast';
import { setBrandPassword } from '@/app/actions/brand-settings';
import styles from './brand.module.css';

function PasswordSection() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await setBrandPassword(password);
      setMessage({ ok: result.ok, text: result.message });
      toast.result(result);
      if (result.ok) setPassword('');
    });
  };

  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Password</p>
      <p className={`${styles.groupHint} u-mb-3`}>
        Change the password you log in with.
      </p>
      <div className="u-maxw-sm">
        <FormField
          label="New password"
          type="password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isPending}
        />
      </div>
      {message && <p className={message.ok ? styles.authNoteOk : styles.authNoteError}>{message.text}</p>}
      <div className="u-mt-3">
        <Button variant="secondary" size="small" disabled={isPending || password.length < 8} onClick={submit}>
          {isPending ? 'Saving' : 'Change password'}
        </Button>
      </div>
    </div>
  );
}

export default function SettingsPanel() {
  return (
    <div>
      <PasswordSection />
    </div>
  );
}
