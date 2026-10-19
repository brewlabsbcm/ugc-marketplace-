'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { setCreatorPassword, deactivateAccount } from '@/app/actions/creator-settings';
import { RATE_BAND_OPTIONS } from '@/lib/options';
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
      if (result.ok) setPassword('');
    });
  };

  return (
    <div style={{ maxWidth: '360px' }}>
      <FormField
        label="New password"
        type="password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={isPending}
      />
      {message && <p className={message.ok ? styles.authNoteOk : styles.authNoteError}>{message.text}</p>}
      <div style={{ marginTop: '0.8rem' }}>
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

      <div style={{ maxWidth: '360px', marginBottom: '1.2rem' }}>
        <span className={styles.groupHint}>Name</span>
        <p style={{ marginTop: '0.3rem' }}>{fullName}</p>
      </div>

      <div style={{ maxWidth: '360px', marginBottom: '1.2rem' }}>
        <span className={styles.groupHint}>Email</span>
        <p style={{ marginTop: '0.3rem' }}>{email}</p>
      </div>

      <PasswordField />
    </div>
  );
}

/** Read-only — the rate band is set by BCN when they review an
 *  application, not something a creator can change from here. */
function RateSection({ rateBand }: { rateBand: string | null }) {
  const label = RATE_BAND_OPTIONS.find((o) => o.value === rateBand)?.label ?? 'Not set yet';

  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Your rate</p>
      <p className={styles.groupHint} style={{ marginBottom: '0.6rem' }}>
        Set by BCN when your application was reviewed.
      </p>
      <p>{label}</p>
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
        router.push(ROUTES.home);
      }
    });
  };

  return (
    <div className={styles.section}>
      <p className={styles.sectionTitle}>Deactivate account</p>
      <p className={styles.groupHint} style={{ marginBottom: '0.8rem' }}>
        Signs you out and ends your access. Reach out to BCN if you want back in later.
      </p>
      {error && <p className={styles.authNoteError}>{error}</p>}
      <Button variant="danger" size="small" disabled={isPending} onClick={() => setConfirmOpen(true)}>
        {isPending ? 'Deactivating' : 'Deactivate account'}
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate your account?"
        message="You'll be signed out immediately and lose access to briefs, your profile, and everything else here. You can apply again later, but someone at BCN will need to help you get back in — this can't be undone from your side."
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
  rateBand,
}: {
  fullName: string;
  email: string;
  rateBand: string | null;
}) {
  return (
    <div>
      <AccountSection fullName={fullName} email={email} />
      <RateSection rateBand={rateBand} />
      <DeactivateSection />
    </div>
  );
}
