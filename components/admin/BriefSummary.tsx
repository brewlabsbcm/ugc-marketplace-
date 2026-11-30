import BriefOwnerSelect from './BriefOwnerSelect';
import CampaignPhasePill from './CampaignPhasePill';
import { owesVideo, type ShortlistEntry } from '@/lib/journeyStage';
import { campaignPhase, overdueDays, payFor, productCost, trackerStage, WHO_LABEL, type Who } from '@/lib/tracker';
import type { Brief } from '@/lib/types';
import { formatDate, formatINR } from '@/lib/utils';
import { briefWork, workText } from '@/lib/pieces';
import styles from './admin.module.css';

/**
 * The brief at a glance, above its tabs: where the campaign stands, how many
 * creators are waiting on whom, the next due date, and the money (rate x
 * videos and product MRPs added up, and what's been paid).
 */
export default function BriefSummary({
  brief,
  shortlist,
  staff,
  briefPay,
}: {
  brief: Brief;
  shortlist: ShortlistEntry[];
  /** The brief's creator pay: what each creator on it is paid. */
  briefPay: number | null;
  staff: { email: string; name: string }[];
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
            {` · ${workText(briefWork(brief))} each`}
            {productNeeded && ' · product shipped'}
            {' · '}
            {briefPay !== null ? (
              `${formatINR(briefPay)} budget per creator`
            ) : unpriced ? (
              <span className={styles.queueError}>a creator has no fee set</span>
            ) : working > 0 ? (
              `${formatINR(pay)} agreed in all`
            ) : (
              'no fees agreed yet'
            )}
          </span>
        </span>
        <span className={`${styles.filterBar} u-mb-0`}>
          <span className={styles.muted}>Run by</span>
          <BriefOwnerSelect briefId={brief.id} brandId={brief.brand_id} owner={brief.owner_email} staff={staff} />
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

    </div>
  );
}
