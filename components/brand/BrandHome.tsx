import Link from 'next/link';
import { LayoutGrid, CircleAlert, Users, Clock } from 'lucide-react';
import NextStepCard from '@/components/shared/NextStepCard';
import HowItWorks from '@/components/shared/HowItWorks';
import { brandBriefStatus, brandNextStep } from '@/lib/nextStep';
import { cx } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import type { BrandApprovalView } from '@/lib/data/approvals';
import styles from './brand.module.css';

const HOW_IT_WORKS = [
  { title: 'Send a brief', text: 'Tell us the product, audience and deadline. It takes a few minutes.' },
  { title: 'BCN casts creators', text: 'We review your brief and pick creators from our roster who fit it.' },
  { title: 'Approve the work', text: 'Scripts and videos come to Approvals. Approve them or ask for changes.' },
  { title: 'Get your videos', text: 'Final files with usage rights. We pay every creator, so you never chase anyone.' },
];

/** Where a brief lives on Briefs, so a row here opens it. */
export function briefHref(briefId: string) {
  return `${ROUTES.brand.dashboard}#brief-${briefId}`;
}

/**
 * A brand's home. It leads with the one thing to do next (lib/nextStep.ts):
 * approvals waiting, a first brief to send, or BCN's review in progress.
 * Then counts and every brief with a one-line status. A brand with no
 * briefs yet gets the four steps a campaign runs on.
 */
export default function BrandHome({
  briefs,
  approvals,
}: {
  briefs: BrandDashboardBrief[];
  approvals: BrandApprovalView[];
}) {
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const pendingReview = briefs.filter(({ brief }) => brief.origin === 'brand' && brief.review_status === 'pending');
  const drafts = briefs.filter(({ brief }) => brief.review_status === 'draft');
  const acceptedCreators = briefs.reduce(
    (sum, b) => sum + b.shortlist.filter((s) => s.decision === 'accepted').length,
    0
  );

  const step = brandNextStep({
    briefCount: briefs.length,
    pendingApprovals: pendingApprovals.length,
    briefsInReview: pendingReview.length,
    drafts: drafts.length,
  });
  const action =
    pendingApprovals.length > 0
      ? { label: 'Review now', href: ROUTES.brand.approvals }
      : drafts.length > 0
        ? { label: drafts.length === 1 ? 'Continue draft' : 'See drafts', href: drafts.length === 1 ? `/brand/briefs/${drafts[0].brief.id}/edit` : ROUTES.brand.dashboard }
        : briefs.length === 0
        ? { label: 'Create a brief', href: ROUTES.brand.createBrief }
        : pendingReview.length > 0
          ? undefined
          : { label: 'Start another brief', href: ROUTES.brand.createBrief };

  if (briefs.length === 0) {
    return (
      <div>
        <NextStepCard step={step} action={action} />
        <HowItWorks steps={HOW_IT_WORKS} />
      </div>
    );
  }

  return (
    <div>
      <NextStepCard step={step} action={action} />

      <div className={styles.statRow}>
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <LayoutGrid size={18} aria-hidden="true" />
          <span className={styles.statValue}>{briefs.length}</span>
          <span className={styles.statLabel}>Briefs</span>
        </Link>
        <Link href={ROUTES.brand.approvals} className={cx(styles.statTile, 'glass')}>
          <CircleAlert size={18} aria-hidden="true" />
          <span className={styles.statValue}>{pendingApprovals.length}</span>
          <span className={styles.statLabel}>Waiting for your approval</span>
        </Link>
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <Clock size={18} aria-hidden="true" />
          <span className={styles.statValue}>{pendingReview.length}</span>
          <span className={styles.statLabel}>With BCN for review</span>
        </Link>
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <Users size={18} aria-hidden="true" />
          <span className={styles.statValue}>{acceptedCreators}</span>
          <span className={styles.statLabel}>Creators working</span>
        </Link>
      </div>

      <div className={styles.section}>
        <p className={styles.sectionTitle}>Your briefs</p>
        <div className={styles.overviewList}>
          {briefs.map(({ brief, shortlist }) => (
            <Link key={brief.id} href={briefHref(brief.id)} className={cx(styles.overviewRow, 'glass')}>
              <div>
                <p className={styles.overviewRowTitle}>{brief.title}</p>
                <p className={styles.approvalBrief}>{brandBriefStatus(brief, shortlist)}</p>
              </div>
              <span className={styles.chevron} aria-hidden="true">
                &rarr;
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
