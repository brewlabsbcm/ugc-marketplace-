import Link from 'next/link';
import { LayoutGrid, CircleAlert, CheckCircle2 } from 'lucide-react';
import StatusPill from '@/components/shared/StatusPill';
import MemeSlot from '@/components/shared/MemeSlot';
import { deriveJourneyStage, stageTone } from '@/lib/journeyStage';
import { cx } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';

function needsAction(brief: MyBriefView): boolean {
  const { script, video } = brief.deliverables;
  if (video?.status === 'rejected') return true;
  return Boolean(script) && !video;
}

/**
 * The real landing page for an approved creator — `/creator/dashboard`
 * used to just redirect straight to Briefs (see app/creator/dashboard/
 * page.tsx). This is the at-a-glance view; Briefs stays the detail/action
 * page for reading a script or submitting a video.
 */
export default function DashboardOverview({ briefs }: { briefs: MyBriefView[] }) {
  const actionable = briefs.filter(needsAction).length;
  const completed = briefs.filter((b) => b.journey.completedAt).length;

  if (briefs.length === 0) {
    return (
      <div className={styles.overviewEmpty}>
        <MemeSlot id="creator-overview-empty" caption="Nothing shortlisted yet — check back soon." />
        <p className={styles.groupHint}>You&rsquo;ll see your campaigns here the moment a brand accepts you.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.statRow}>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <LayoutGrid size={18} aria-hidden="true" />
          <span className={styles.statValue}>{briefs.length}</span>
          <span className={styles.statLabel}>Active briefs</span>
        </Link>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <CircleAlert size={18} aria-hidden="true" />
          <span className={styles.statValue}>{actionable}</span>
          <span className={styles.statLabel}>Needs your action</span>
        </Link>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <CheckCircle2 size={18} aria-hidden="true" />
          <span className={styles.statValue}>{completed}</span>
          <span className={styles.statLabel}>Completed</span>
        </Link>
      </div>

      <div className={styles.overviewList}>
        {briefs.map((b) => {
          const stage = deriveJourneyStage(b, true, true);
          return (
            <Link key={b.briefId} href={ROUTES.creator.briefs} className={cx(styles.overviewRow, 'glass')}>
              <div>
                <p className={styles.briefBrand}>{b.brandName}</p>
                <p className={styles.overviewRowTitle}>{b.title}</p>
              </div>
              <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
