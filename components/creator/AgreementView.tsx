'use client';

import { useState, useTransition } from 'react';
import { FileSignature } from 'lucide-react';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { acceptMou } from '@/app/actions/creator-journey';
import styles from './creator.module.css';

/** The per-brief Campaign Agreement (rate + deliverables for this one
 *  project) — not the platform-wide Creator Agreement signed once at
 *  onboarding (AgreementGate.tsx), a different, narrower thing with a
 *  similar name on purpose avoided here. Signing this on-platform is what
 *  unlocks script/video below; no email round-trip needed any more. */
export default function AgreementView({
  briefId,
  link,
  sentAt,
}: {
  briefId: string;
  link: string | null;
  sentAt: string | null;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const sign = () => {
    setError('');
    startTransition(async () => {
      const result = await acceptMou(briefId);
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.message);
      }
      // On success the row's mou_received_at flips, the page revalidates,
      // and this component stops rendering at all (MyBriefs switches to
      // ScriptView/DeliverableSection) — no local "signed" state needed.
    });
  };

  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          <FileSignature size={14} aria-hidden="true" />
          Campaign agreement
        </span>
        {sentAt && <StatusPill status="pending" tone="warning" label="Awaiting your signature" />}
      </div>

      {sentAt ? (
        <>
          {link && (
            <p className={styles.contentBox}>
              <a href={link} target="_blank" rel="noreferrer" className={styles.contentLink}>
                Review the agreement
              </a>
            </p>
          )}
          <p className={styles.groupHint}>
            Review it, then sign below. Your script and video steps open up the moment you do.
          </p>

          {error && <p className={styles.fieldError}>{error}</p>}

          <div style={{ marginTop: '0.8rem' }}>
            <Button variant="primary" size="small" disabled={isPending} onClick={() => setConfirmOpen(true)}>
              {isPending ? 'Signing' : 'Agree & sign'}
            </Button>
          </div>

          <ConfirmDialog
            open={confirmOpen}
            title="Sign this agreement?"
            message="This confirms you agree to the rate and deliverables BCN set for this campaign. Your script and video steps unlock right after."
            confirmLabel="Agree & sign"
            isPending={isPending}
            onConfirm={sign}
            onCancel={() => setConfirmOpen(false)}
          />
        </>
      ) : (
        <p className={styles.groupHint}>
          BCN will share your agreement here once your commercials are finalized — your script and video steps open
          up right after you sign it.
        </p>
      )}
    </div>
  );
}
