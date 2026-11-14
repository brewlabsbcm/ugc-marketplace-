'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { toast } from '@/lib/toast';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { setCreatorPassword, deactivateAccount } from '@/app/actions/creator-settings';
import { ROUTES } from '@/lib/routes';
import styles from './creator.module.css';

function PasswordField() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await setCreatorPassword(password);
      setMessage({ ok: result.ok, text: result.message });
      toast.result(result);
      if (result.ok) setPassword('');
    });
  };

  return (
    <div className="u-maxw-sm">
      <FormField
        label="New password"
        type="password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={isPending}
      />
      {message && <p className={message.ok ? styles.authNoteOk : styles.authNoteError}>{message.text}</p>}
      <div className="u-mt-3">
        <Button variant="secondary" size="small" disabled={isPending || password.length < 8} onClick={submit}>
          {isPending ? 'Saving' : 'Change password'}
        </Button>
      </div>
    </div>
  );
}

/** Name and email are both display-only here (changing either is a BCN
 *  concern, not something a creator edits from this page); only the
 *  password has its own save action. */
function AccountSection({ fullName, email }: { fullName: string; email: string }) {
  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Account</p>

      <div className="u-maxw-sm u-mb-4">
        <span className={styles.groupHint}>Name</span>
        <p className="u-mt-2">{fullName}</p>
      </div>

      <div className="u-maxw-sm u-mb-4">
        <span className={styles.groupHint}>Email</span>
        <p className="u-mt-2">{email}</p>
      </div>

      <PasswordField />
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
      const result = await deactivateAccount();
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(`${ROUTES.login}?reason=left`);
      }
    });
  };

  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Deactivate account</p>
      <p className={`${styles.groupHint} u-mb-3`}>
        Signs you out and ends your access. Reach out to BCN if you want back in later.
      </p>
      {error && <p className={styles.authNoteError}>{error}</p>}
      <Button variant="danger" size="small" disabled={isPending} onClick={() => setConfirmOpen(true)}>
        {isPending ? 'Deactivating' : 'Deactivate account'}
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate your account?"
        message="You'll be logged out straight away and lose access to your campaigns and profile. To come back later, write to brew@blackcoffee.media and BCN will reopen your account."
        confirmLabel="Deactivate"
        danger
        isPending={isPending}
        onConfirm={deactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default function SettingsPanel({
  fullName,
  email,
}: {
  fullName: string;
  email: string;
}) {
  return (
    <div>
      <AccountSection fullName={fullName} email={email} />
      <DeactivateSection />
    </div>
  );
}
