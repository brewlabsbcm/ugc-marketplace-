'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, FileSignature, Upload } from '@/components/ui/icons';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import FilePreview from '@/components/shared/FilePreview';
import { sendSignedAgreementLink, uploadSignedAgreement } from '@/app/actions/creator-journey';
import { safeHref } from '@/lib/safeUrl';
import { useConfirm } from '@/components/shared/useConfirm';
import { agreementHref } from '@/lib/agreementLinks';
import { formatDate } from '@/lib/utils';
import type { CreatorJourney } from '@/lib/journeyStage';
import styles from './creator.module.css';
import { toast } from '@/lib/toast';

/**
 * The per-brief campaign agreement (rate and deliverables for this one
 * campaign), not the platform-wide Creator Agreement signed once at
 * onboarding. Three steps: read what BCN sent (shown right here, no
 * download needed), sign it, and send the signed copy back, as a file or
 * a link. BCN then checks it and accepts it (or asks for a new one, with a
 * note shown here), which is what unlocks the script and video.
 */
export default function AgreementView({ briefId, journey }: { briefId: string; journey: CreatorJourney }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [fileName, setFileName] = useState('');
  const [link, setLink] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  if (!journey.mouSentAt) {
    return (
      <div className={styles.deliverableBlock}>
        <div className={styles.deliverableHead}>
          <span className={styles.groupLabel}>
            <FileSignature size={14} aria-hidden="true" />
            Campaign agreement
          </span>
        </div>
        <p className={styles.groupHint}>
          BCN is preparing your agreement. It will appear here to read and sign.
        </p>
      </div>
    );
  }

  const agreementFile = journey.mouHasFile ? agreementHref(briefId, 'me', 'agreement') : null;
  const agreementLink = !agreementFile ? safeHref(journey.mouLink) : undefined;
  const waitingOnBcn = Boolean(journey.signedMouUploadedAt) && !replacing;

  const sendLink = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => sendSignedAgreementLink(briefId, link));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setReplacing(false);
        setLink('');
        router.refresh();
      }
    });
  };

  const upload = () => {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError('Choose your signed copy first.');
      return;
    }
    setError('');
    const data = new FormData();
    data.set('briefId', briefId);
    data.set('file', file);
    startTransition(async () => {
      const result = await toast.action(() => uploadSignedAgreement(data));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setReplacing(false);
        setFileName('');
        router.refresh();
      }
    });
  };

  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          <FileSignature size={14} aria-hidden="true" />
          Campaign agreement
        </span>
        {waitingOnBcn ? (
          <StatusPill status="pending" tone="info" label="With BCN to check" />
        ) : (
          <StatusPill status="pending" tone="warning" label="Waiting for your signature" />
        )}
      </div>

      {waitingOnBcn ? (
        <div className={styles.agreementDone}>
          <p>
            You sent your signed copy on {formatDate(journey.signedMouUploadedAt!)}. BCN is checking it; your
            script appears here once it is accepted.
          </p>
          <div className={styles.agreementLinks}>
            <a
              href={journey.signedMouLink ? safeHref(journey.signedMouLink) : agreementHref(briefId, 'me', 'signed')}
              target="_blank"
              rel="noreferrer"
              className={styles.contentLink}
            >
              View what you sent
            </a>
            <button type="button" className={styles.textButton} onClick={() => setReplacing(true)}>
              Send a different copy
            </button>
          </div>
        </div>
      ) : (
        <>
          {journey.signedMouFeedback && (
            <p className={styles.feedbackBox}>BCN needs a new signed copy: {journey.signedMouFeedback}</p>
          )}

          <ol className={styles.agreementSteps}>
            <li>
              <span className={styles.agreementStepTitle}>Read the agreement</span>
              <span className={styles.groupHint}>It has the rate and deliverables for this campaign.</span>
              {agreementFile ? (
                <FilePreview src={agreementFile} title="Your campaign agreement" />
              ) : agreementLink ? (
                // A plain link, not Button's client-side <Link>: BCN's own
                // link to the agreement, on another site.
                <a href={agreementLink} target="_blank" rel="noreferrer" className={styles.downloadButton}>
                  <ExternalLink size={14} aria-hidden="true" /> Open the agreement
                </a>
              ) : (
                <span className={styles.groupHint}>BCN has not attached the agreement yet. Check back shortly.</span>
              )}
            </li>
            <li>
              <span className={styles.agreementStepTitle}>Sign it</span>
              <span className={styles.groupHint}>
                Print, sign and scan it, or sign it in a PDF app on your phone. Sign every page that asks for a
                signature.
              </span>
            </li>
            <li>
              <span className={styles.agreementStepTitle}>Send the signed copy</span>
              <span className={styles.groupHint}>
                A PDF or a clear photo of each signed page (up to 10 MB), or a link to it (Drive, or the e-sign page).
              </span>
              <label className={styles.filePick}>
                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
                  disabled={isPending}
                />
                <Upload size={14} aria-hidden="true" />
                {fileName || 'Choose file'}
              </label>
              {error && <span className={styles.fieldError}>{error}</span>}
              <div className={styles.agreementLinks}>
                <Button
                  variant="primary"
                  size="small"
                  disabled={isPending || !fileName}
                  onClick={() =>
                    confirm(
                      {
                        title: 'Send your signed agreement?',
                        message: `${fileName} goes to BCN to check. Make sure it's signed on every page that needs it.`,
                        confirmLabel: 'Send signed copy',
                      },
                      upload
                    )
                  }
                >
                  {isPending ? 'Uploading' : 'Send signed copy'}
                </Button>
                {replacing && (
                  <button type="button" className={styles.textButton} onClick={() => setReplacing(false)}>
                    Cancel
                  </button>
                )}
              </div>
              <span className={styles.groupHint}>Or paste a link instead:</span>
              <div className={styles.agreementLinks}>
                <input
                  className={styles.linkInput}
                  placeholder="https://drive.google.com/…"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  disabled={isPending}
                  aria-label="Link to your signed agreement"
                />
                <Button
                  variant="secondary"
                  size="small"
                  disabled={isPending || !link.trim()}
                  onClick={() =>
                    confirm(
                      {
                        title: 'Send this link to your signed agreement?',
                        message: 'BCN opens it to check your signature. Make sure anyone with the link can view it.',
                        confirmLabel: 'Send link',
                      },
                      sendLink
                    )
                  }
                >
                  Send link
                </Button>
              </div>
            </li>
          </ol>
        </>
      )}
      {confirmDialog}
    </div>
  );
}
