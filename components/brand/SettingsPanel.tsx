'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { toast } from '@/lib/toast';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { setBrandPassword, deactivateBrandAccount } from '@/app/actions/brand-settings';
import { ROUTES } from '@/lib/routes';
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

function DeactivateSection() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const deactivate = () => {
    setError('');
    startTransition(async () => {
      const result = await deactivateBrandAccount();
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(`${ROUTES.login}?reason=inactive`);
      }
    });
  };

  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Deactivate account</p>
      <p className={`${styles.groupHint} u-mb-3`}>
        Signs you out and ends access to every brief. Contact BCN if you want back in later.
      </p>
      {error && <p className={styles.authNoteError}>{error}</p>}
      <Button variant="danger" size="small" disabled={isPending} onClick={() => setConfirmOpen(true)}>
        {isPending ? 'Deactivating' : 'Deactivate account'}
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate your account?"
        message="You'll be logged out straight away and lose access to every brief here. You can't turn it back on yourself: write to brew@blackcoffee.media if you change your mind."
        confirmLabel="Deactivate"
        danger
        isPending={isPending}
        onConfirm={deactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default function SettingsPanel() {
  return (
    <div>
      <PasswordSection />
      <DeactivateSection />
    </div>
  );
}
