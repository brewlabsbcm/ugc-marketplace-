import Button from '@/components/shared/Button';
import ScriptView from './ScriptView';
import DeliverableSection from './DeliverableSection';
import AgreementView from './AgreementView';
import ChecklistRow from '@/components/shared/ChecklistRow';
import StatusPill from '@/components/shared/StatusPill';
import { deriveChecklist, deriveJourneyStage, stageTone } from '@/lib/journeyStage';
import { creatorNextStep } from '@/lib/nextStep';
import { agreementHref } from '@/lib/agreementLinks';
import { ROUTES } from '@/lib/routes';
import { cx, formatDate } from '@/lib/utils';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';
import { safeHref } from '@/lib/safeUrl';

/** Every campaign the creator is on, each card opening with what to do
 *  now (lib/nextStep.ts) before the steps, agreement, script and video.
 *  Each card carries an id so the home's rows can open it directly. */
/** The product for this campaign and where it is: what's coming, its
 *  shipping status (with tracking only when BCN added it), and a nudge
 *  to add an address when BCN has nowhere to send it. */
function ProductShipping({ b, hasAddress }: { b: MyBriefView; hasAddress: boolean }) {
  const shipping = b.journey.shippingStatus;
  if (!b.product.needed && shipping === 'not_shipped') return null;

  const status =
    shipping === 'delivered'
      ? `Delivered${b.journey.deliveredAt ? ` ${formatDate(b.journey.deliveredAt)}` : ''}`
      : shipping === 'shipped'
        ? `On its way${b.journey.shippedAt ? ` · shipped ${formatDate(b.journey.shippedAt)}` : ''}`
        : 'Not shipped yet';

  return (
    <div className={styles.infoBox}>
      <p className={styles.infoTitle}>Product</p>
      {b.product.details && <p>{b.product.details}</p>}
      <p className={styles.groupHint}>
        {status}
        {b.journey.shippingTracking && shipping !== 'not_shipped' && (
          <>
            {' · '}
            <a href={safeHref(b.journey.shippingTracking)} target="_blank" rel="noopener noreferrer" className={styles.contentLink}>
              Track it
            </a>
          </>
        )}
        {b.product.returnAfter && ' · send it back after the shoot'}
      </p>
      {!hasAddress && shipping === 'not_shipped' && (
        <p className={styles.infoAction}>
          BCN needs your address to send it.{' '}
          <a href={`${ROUTES.creator.profile}#address`} className={styles.contentLink}>
            Add your shipping address →
          </a>
        </p>
      )}
    </div>
  );
}

/** What this campaign earned them, once it's complete: the amount and
 *  whether it's paid yet. */
function Earnings({ b }: { b: MyBriefView }) {
  if (!b.journey.completedAt && !b.journey.paymentCompletedAt) return null;
  return (
    <div className={styles.infoBox} data-tone={b.journey.paymentCompletedAt ? 'paid' : 'due'}>
      <p className={styles.infoTitle}>Earnings</p>
      <p className={styles.earningsAmount}>
        {b.pay !== null ? `₹${b.pay.toLocaleString('en-IN')}` : 'BCN will confirm the amount'}
      </p>
      <p className={styles.groupHint}>
        {b.journey.paymentCompletedAt
          ? `Paid on ${formatDate(b.journey.paymentCompletedAt)}`
          : 'Payment pending. BCN pays within 15 days of your invoice.'}
      </p>
    </div>
  );
}

export default function MyBriefs({ briefs, hasAddress = true }: { briefs: MyBriefView[]; hasAddress?: boolean }) {
  if (briefs.length === 0) {
    return (
      <div className={styles.overviewEmpty}>
        <p className={styles.groupHint}>
          No campaigns yet. Apply to open briefs under Find work; when a brand picks you, the campaign shows up here.
        </p>
        <div>
          <Button variant="primary" href={ROUTES.creator.opportunities} arrow>
            Find work
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {briefs.map((b) => {
        const stage = deriveJourneyStage(b, true, true);
        const step = creatorNextStep(b);
        return (
          <div
            key={b.briefId}
            id={`campaign-${b.briefId}`}
            className={cx(styles.briefCard, styles.campaignAnchor, 'glass')}
            data-tone={stageTone(stage)}
          >
            <div className={styles.briefHead}>
              <div>
                <p className={styles.briefBrand}>{b.brandName}</p>
                <h3>{b.title}</h3>
              </div>
              <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
            </div>
            {b.message && <p className={styles.groupHint}>{b.message}</p>}

            <div className={cx(styles.cardNext, step.needsYou && styles.cardNextYou)}>
              <strong>{step.needsYou ? `Next: ${step.title}` : step.title}</strong>
              {step.detail}
              {b.journey.videoDueDate && !b.deliverables.video && !b.journey.completedAt && (
                <span
                  className={styles.dueLine}
                  data-overdue={b.journey.videoDueDate < new Date().toISOString().slice(0, 10)}
                >
                  Video due {formatDate(b.journey.videoDueDate)}
                </span>
              )}
            </div>

            <ChecklistRow steps={deriveChecklist(b, true)} />

            <Earnings b={b} />
            <ProductShipping b={b} hasAddress={hasAddress} />

            {b.journey.mouReceivedAt ? (
              <>
                {b.journey.hasSignedMou && (
                  <p className={styles.agreementAccepted}>
                    Agreement signed and accepted &middot;{' '}
                    <a
                      href={agreementHref(b.briefId, 'me', 'signed')}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.contentLink}
                    >
                      your signed copy
                    </a>
                  </p>
                )}
                <ScriptView content={b.deliverables.script?.content ?? null} />
                <DeliverableSection
                  briefId={b.briefId}
                  deliverable={b.deliverables.video}
                  history={b.videoHistory}
                  locked={!b.deliverables.script}
                  lockedMessage="BCN will share a script here first — the video opens up once they do."
                />
              </>
            ) : (
              <AgreementView briefId={b.briefId} journey={b.journey} />
            )}
          </div>
        );
      })}
    </div>
  );
}
