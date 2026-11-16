import BriefOwnerSelect from './BriefOwnerSelect';
import CampaignPhasePill from './CampaignPhasePill';
import { owesVideo, type ShortlistEntry } from '@/lib/journeyStage';
import { campaignPhase, overdueDays, payFor, productCost, trackerStage, WHO_LABEL, type Who } from '@/lib/tracker';
import type { Brief } from '@/lib/types';
import { formatDate, formatINR } from '@/lib/utils';
import styles from './admin.module.css';

const FLOW: { step: string; who: Who }[] = [
  { step: 'Confirm creator', who: 'bcn' },
  { step: 'Agreement signed', who: 'creator' },
  { step: 'Ship the product', who: 'bcn' },
  { step: 'Share the script', who: 'bcn' },
  { step: 'Creator shoots', who: 'creator' },
  { step: 'Review the video', who: 'bcn' },
  { step: 'Brand approves', who: 'brand' },
  { step: 'Mark done', who: 'bcn' },
  { step: 'Pay the creator', who: 'bcn' },
];

/**
 * The brief at a glance, above its tabs: where the campaign stands, how many
 * creators are waiting on whom, the next due date, and the money (rate x
 * videos and product MRPs added up, and what's been paid). Plus a short
 * "how a campaign moves" guide for anyone new to the team.
 */
export default function BriefSummary({
  brief,
  shortlist,
  admins,
  briefPay,
}: {
  brief: Brief;
  shortlist: ShortlistEntry[];
  /** The brief's creator pay: what each creator on it is paid. */
  briefPay: number | null;
  admins: readonly string[];
}) {
  const productNeeded = brief.product_needed === true;
  const who: Record<Who, number> = { bcn: 0, creator: 0, brand: 0, done: 0, out: 0 };
  let pay = 0;
  let paid = 0;
  let products = 0;
  let overdue = 0;
  let nextDue: string | null = null;
  for (const e of shortlist) {
    who[trackerStage(e, productNeeded).who] += 1;
    if (e.decision !== 'accepted') continue;
    const total = payFor(e, briefPay) ?? 0;
    pay += total;
    if (e.journey.paymentCompletedAt) paid += total;
    products += productCost(e.tracking) ?? 0;
    if (overdueDays(e) > 0) overdue += 1;
    const due = e.journey.videoDueDate;
    const waiting = owesVideo(e.deliverables);
    if (due && waiting && !e.journey.completedAt && (!nextDue || due < nextDue)) nextDue = due;
  }
  const working = shortlist.filter((e) => e.decision === 'accepted').length;
  const unpriced = shortlist.some((e) => e.decision === 'accepted' && payFor(e, briefPay) === null);
  const phase = campaignPhase(brief, { accepted: working, paid: who.done });

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <span className={`${styles.filterBar} u-mb-0`}>
          <CampaignPhasePill phase={phase} inFindWork={brief.open_for_applications} />
          <span className={styles.muted}>
            {working} creator{working === 1 ? '' : 's'} confirmed
            {brief.creators_needed !== null && ` of ${brief.creators_needed} needed`}
            {brief.videos_needed !== null && ` · ${brief.videos_needed} video${brief.videos_needed === 1 ? '' : 's'} each`}
            {productNeeded && ' · product shipped'}
            {' · '}
            {briefPay !== null ? (
              `${formatINR(briefPay)} a video to start`
            ) : unpriced ? (
              <span className={styles.queueError}>a confirmed creator has no fee agreed</span>
            ) : working > 0 ? (
              `${formatINR(pay)} agreed in all`
            ) : (
              'no fees agreed yet'
            )}
          </span>
        </span>
        <span className={`${styles.filterBar} u-mb-0`}>
          <span className={styles.muted}>Owner</span>
          <BriefOwnerSelect briefId={brief.id} brandId={brief.brand_id} owner={brief.owner_email} admins={admins} />
        </span>
      </div>

      <div className={styles.summaryGrid}>
        {(['bcn', 'creator', 'brand', 'done'] as Who[]).map((w) => (
          <div key={w} className={styles.summaryCell} data-hot={w === 'bcn' && who.bcn > 0}>
            <span className={styles.summaryLabel}>
              <span className={styles.whoDot} data-who={w} aria-hidden="true" />
              {w === 'done' ? 'Paid' : WHO_LABEL[w]}
            </span>
            <span className={styles.summaryValue}>{who[w]}</span>
          </div>
        ))}
        <div className={styles.summaryCell} data-hot={overdue > 0}>
          <span className={styles.summaryLabel}>Next video due</span>
          <span className={`${styles.summaryValue} u-text-0`}>
            {nextDue ? formatDate(nextDue) : 'Not set'}
            {overdue > 0 && <span className={styles.overdueBadge} style={{ marginLeft: '0.4rem' }}>{overdue} late</span>}
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Creator pay</span>
          <span className={`${styles.summaryValue} u-text-0`}>
            {pay ? formatINR(pay) : 'Not set'}
            {pay > 0 && <span className={styles.sheetSub}>{formatINR(paid)} paid</span>}
          </span>
        </div>
        {productNeeded && (
          <div className={styles.summaryCell}>
            <span className={styles.summaryLabel}>Product cost</span>
            <span className={`${styles.summaryValue} u-text-0`}>
              {products ? formatINR(products) : 'Not set'}
            </span>
          </div>
        )}
      </div>

      <details className={styles.flowGuide}>
        <summary>How a campaign moves</summary>
        <ol className={styles.flowList}>
          {FLOW.filter((f) => productNeeded || f.step !== 'Ship the product').map((f) => (
            <li key={f.step}>
              <span className={styles.whoDot} data-who={f.who} aria-hidden="true" />
              {f.step}
            </li>
          ))}
        </ol>
        <p className={styles.muted}>
          Each creator is a row on the Creators tab. Its stage is worked out from what has happened, so there&rsquo;s no
          status to type. The coloured dot says who the next move is with. Rows with a filled button need us, and the button does the
          next step. Marking a product delivered sets the video due date from the creator&rsquo;s turnaround. When the
          brand approves a video, it&rsquo;s approved for the creator too.
        </p>
      </details>
    </div>
  );
}
