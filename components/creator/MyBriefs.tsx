import Link from 'next/link';
import { ChevronRight } from '@/components/ui/icons';
import Button from '@/components/shared/Button';
import ScriptView from './ScriptView';
import DeliverableSection from './DeliverableSection';
import AgreementView from './AgreementView';
import ChecklistRow from '@/components/shared/ChecklistRow';
import StatusPill from '@/components/shared/StatusPill';
import { deriveChecklist, deriveJourneyStage, owesVideo, scriptFor, slotOf, stageTone, videoFor, pieceLabel, pieceSlots } from '@/lib/journeyStage';
import { creatorNextStep } from '@/lib/nextStep';
import { agreementHref } from '@/lib/agreementLinks';
import { creatorCampaignPath, ROUTES } from '@/lib/routes';
import { cx, formatDate } from '@/lib/utils';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';
import CampaignMessages from './CampaignMessages';
import type { CreatorThreads } from '@/lib/data/creatorMessages';
import { safeHref } from '@/lib/safeUrl';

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
      {b.productProblem && <p className={styles.infoAction}>{b.productProblem === 'late' ? 'It is running late. BCN moved your dates.' : `It was ${b.productProblem}. BCN is sending another and moved your dates.`}</p>}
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
          <Link href={`${ROUTES.creator.profile}?tab=address`} className={styles.contentLink}>
            Add your shipping address
          </Link>
        </p>
      )}
    </div>
  );
}

/** Their steps with a date each: red once late, frozen while on hold. */
function YourDates({ b }: { b: MyBriefView }) {
  if (!b.schedule.length) return null;
  return (
    <div className={styles.infoBox}>
      <p className={styles.infoTitle}>{b.paused ? 'Your dates (on hold)' : 'Your dates'}</p>
      <ul className="grid gap-1 text-sm">
        {b.schedule.map((r) => (
          <li key={r.step} className="flex justify-between gap-3">
            <span>{r.step === 'agreement' ? 'Sign the agreement' : r.step === 'product' ? 'Product reaches you' : r.step === 'script' ? 'Script ready' : 'Send your video'}</span>
            <span className={cx('tabular-nums', r.state === 'late' && 'font-semibold text-[var(--danger)]', r.state === 'done' && 'text-muted-foreground')}>
              {r.state === 'done' ? 'Done' : `${formatDate(r.due)}${r.state === 'late' ? ' · late' : r.state === 'reminder' ? ' · tomorrow' : ''}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What this campaign earned them, once it's complete: the amount and
 *  whether it's paid yet. */
function Earnings({ b }: { b: MyBriefView }) {
  if (!b.journey.completedAt && !b.journey.paymentCompletedAt) return null;
  const paid = Boolean(b.journey.paymentCompletedAt);
  return (
    <div className={styles.infoBox} data-tone={paid ? 'paid' : 'due'}>
      <p className={styles.infoTitle}>Payment</p>
      <p className={styles.earningsAmount}>{b.pay !== null ? `₹${b.pay.toLocaleString('en-IN')}` : 'BCN will confirm the amount'}</p>
      <p className={styles.groupHint}>
        {paid
          ? `Paid on ${formatDate(b.journey.paymentCompletedAt!)}`
          : b.invoice.receivedAt
            ? `Invoice sent ${formatDate(b.invoice.receivedAt)}. BCN pays within 15 days.`
            : 'Your invoice is under Earnings, Invoices.'}
      </p>
    </div>
  );
}

/**
 * One campaign, on its own page: what to do now, the steps, the agreement,
 * product, script and videos, earnings and messages with BCN. The page
 * header carries the brand and title.
 */
export function CampaignDetail({
  b,
  hasAddress = true,
  threads,
}: {
  b: MyBriefView;
  hasAddress?: boolean;
  threads: CreatorThreads;
}) {
  const step = creatorNextStep(b);
  return (
    <div className={styles.campaignDetail}>
      {b.message && <p className={styles.groupHint}>{b.message}</p>}

      <div className={cx(styles.cardNext, step.needsYou && styles.cardNextYou)}>
        <strong>{step.needsYou ? `Next: ${step.title}` : step.title}</strong>
        {step.detail}
        {b.paused && <span className={styles.dueLine}>On hold. Nothing is due until BCN carries on.</span>}
        {!b.paused && b.journey.videoDueDate && owesVideo(b.deliverables) && !b.journey.completedAt && (
          <span
            className={styles.dueLine}
            data-overdue={b.journey.videoDueDate < new Date().toISOString().slice(0, 10)}
          >
            Due {formatDate(b.journey.videoDueDate)}
          </span>
        )}
      </div>

      <ChecklistRow steps={deriveChecklist(b, true, b.product.needed)} />
      {b.terms && (
        <div className={styles.infoBox}>
          <p className={styles.infoTitle}>What you agreed</p>
          <p className={styles.earningsAmount}>{b.pay !== null ? `₹${b.pay.toLocaleString('en-IN')}` : ''}</p>
          <p className={styles.groupHint}>{b.terms}</p>
        </div>
      )}
      <YourDates b={b} />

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
          {(() => {
            // One box per piece they agreed to make; Video 1's script
            // covers anything without its own.
            const slots = pieceSlots(b.deliverables);
            const many = slots.length > 1;
            const ownScripts = b.deliverables.scripts.filter((d) => slotOf(d) > 1).length > 0;
            return (
              <>
                {!many || !ownScripts ? (
                  <ScriptView content={scriptFor(b.deliverables, 1)?.content ?? null} />
                ) : null}
                {many && (
                  <p className={styles.groupHint}>
                    You have {slots.length} to send, each in its own box.
                  </p>
                )}
                {slots.map((slot) => {
                  const video = videoFor(b.deliverables, slot);
                  const own = b.deliverables.scripts.find((d) => slotOf(d) === slot);
                  return (
                    <div key={slot}>
                      {many && ownScripts && (
                        <ScriptView
                          content={scriptFor(b.deliverables, slot)?.content ?? null}
                          label={`Script for ${pieceLabel(b.deliverables, slot)}${own || slot === slots[0] ? '' : ' (shared)'}`}
                        />
                      )}
                      <DeliverableSection
                        briefId={b.briefId}
                        slot={slot}
                        label={pieceLabel(b.deliverables, slot)}
                        deliverable={video}
                        history={video ? b.videoHistory[video.id] ?? [] : []}
                        locked={b.videoLock !== null && (!video || video.status === 'rejected') && (b.paused || !video)}
                        lockedMessage={b.videoLock ?? undefined}
                      />
                    </div>
                  );
                })}
              </>
            );
          })()}
        </>
      ) : b.journey.mouSentAt ? (
        <AgreementView briefId={b.briefId} journey={b.journey} />
      ) : null}

      <CampaignMessages briefId={b.briefId} messages={threads.byBrief[b.briefId] ?? []} available={threads.available} />
    </div>
  );
}

/**
 * Every campaign the creator is on, one row each: brand, title, what to
 * do next and where it stands. A row opens the campaign's own page.
 */
export default function MyBriefs({ briefs }: { briefs: MyBriefView[] }) {
  if (briefs.length === 0) {
    return (
      <div className={styles.overviewEmpty}>
        <p className={styles.groupHint}>
          No campaigns yet. Apply to a brief under Find work.
        </p>
        <div>
          <Button variant="primary" href={ROUTES.creator.opportunities}>
            Find work
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ul className={styles.campaignList}>
      {briefs.map((b) => {
        const stage = deriveJourneyStage(b, true, true);
        const step = creatorNextStep(b);
        return (
          <li key={b.briefId}>
            <Link href={creatorCampaignPath(b.briefId)} className={styles.campaignRow}>
              <span className={styles.campaignMain}>
                <span className={styles.campaignBrand}>{b.brandName}</span>
                <span className={styles.campaignTitle}>{b.title}</span>
                <span className={cx(styles.campaignNext, step.needsYou && styles.campaignNextYou)}>
                  {step.needsYou ? `Next: ${step.title}` : step.title}
                </span>
              </span>
              <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
              <ChevronRight size={18} className={styles.campaignChevron} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
