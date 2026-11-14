import Link from 'next/link';
import { LayoutGrid, CircleAlert, CheckCircle2 } from 'lucide-react';
import StatusPill from '@/components/shared/StatusPill';
import NextStepCard from '@/components/shared/NextStepCard';
import HowItWorks from '@/components/shared/HowItWorks';
import { deriveJourneyStage, stageTone } from '@/lib/journeyStage';
import { creatorNextStep, mostUrgent } from '@/lib/nextStep';
import { cx } from '@/lib/utils';
import { creatorCampaignPath, ROUTES } from '@/lib/routes';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';

const HOW_IT_WORKS = [
  { title: 'Apply to a brief', text: 'Pick open briefs that fit you under Find work and apply in one tap.' },
  { title: 'Get picked and sign', text: 'If the brand picks you, sign the campaign agreement right here.' },
  { title: 'Shoot from the script', text: 'BCN shares the script. Shoot it, then paste your video link.' },
  { title: 'Get paid', text: 'Once your video is approved, you are paid within 15 days of your invoice.' },
];

/** Where a campaign card lives on My campaigns, so a row here opens it. */
export function campaignHref(briefId: string) {
  return creatorCampaignPath(briefId);
}

/**
 * An approved creator's home. It leads with the one thing to do next
 * (lib/nextStep.ts), across every campaign, then lists the campaigns with
 * each one's own next step. A creator with no campaigns yet gets the four
 * steps the network runs on and a way into Find work instead.
 */
export default function DashboardOverview({ briefs, openToApply }: { briefs: MyBriefView[]; openToApply: number }) {
  if (briefs.length === 0) {
    return (
      <div>
        <NextStepCard
          step={{
            title: openToApply > 0 ? `Apply to an open brief` : 'New briefs are on their way',
            detail:
              openToApply > 0
                ? `${openToApply} ${openToApply === 1 ? 'brief is' : 'briefs are'} open right now. Apply to the ones that fit you; if a brand picks you, it shows up here.`
                : 'There are no open briefs right now. New ones are posted under Find work, so check back soon.',
            needsYou: openToApply > 0,
          }}
          action={{ label: 'Find work', href: ROUTES.creator.opportunities }}
        />
        <HowItWorks steps={HOW_IT_WORKS} />
      </div>
    );
  }

  const needsYou = briefs.filter((b) => creatorNextStep(b).needsYou).length;
  const completed = briefs.filter((b) => b.journey.completedAt).length;
  const first = mostUrgent(briefs, creatorNextStep)!;

  return (
    <div>
      <NextStepCard
        step={creatorNextStep(first)}
        context={`${first.brandName} · ${first.title}`}
        action={{ label: 'Open campaign', href: campaignHref(first.briefId) }}
      />

      <div className={styles.statRow}>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <LayoutGrid size={18} aria-hidden="true" />
          <span className={styles.statValue}>{briefs.length}</span>
          <span className={styles.statLabel}>Campaigns</span>
        </Link>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <CircleAlert size={18} aria-hidden="true" />
          <span className={styles.statValue}>{needsYou}</span>
          <span className={styles.statLabel}>Waiting on you</span>
        </Link>
        <Link href={ROUTES.creator.briefs} className={cx(styles.statTile, 'glass')}>
          <CheckCircle2 size={18} aria-hidden="true" />
          <span className={styles.statValue}>{completed}</span>
          <span className={styles.statLabel}>Completed</span>
        </Link>
      </div>

      <p className={styles.sectionTitle}>Your campaigns</p>
      <div className={styles.overviewList}>
        {briefs.map((b) => {
          const stage = deriveJourneyStage(b, true, true);
          const step = creatorNextStep(b);
          return (
            <Link key={b.briefId} href={campaignHref(b.briefId)} className={cx(styles.overviewRow, 'glass')}>
              <div>
                <p className={styles.briefBrand}>{b.brandName}</p>
                <p className={styles.overviewRowTitle}>{b.title}</p>
                <p className={cx(styles.rowStep, step.needsYou && styles.rowStepYou)}>
                  {step.needsYou ? 'Next: ' : ''}
                  {step.title}
                </p>
              </div>
              <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
