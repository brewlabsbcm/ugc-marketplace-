import Link from 'next/link';
import StatusPill from '@/components/shared/StatusPill';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import styles from './OpportunitiesList.module.css';
import creatorStyles from './creator.module.css';

function OpportunityCard({ opportunity }: { opportunity: OpportunityView }) {
  return (
    <Link href={`${ROUTES.creator.opportunities}/${opportunity.briefId}`} className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.brandRow}>
          <BrandAvatar name={opportunity.brandName} size={36} />
          <span className={styles.brandName}>{opportunity.brandName}</span>
        </div>
        {opportunity.applicationStatus && (
          <StatusPill
            status={opportunity.applicationStatus}
            label={opportunity.applicationStatus === 'pending' ? 'Applied' : undefined}
          />
        )}
      </div>

      <h3 className={styles.title}>{opportunity.title}</h3>

      {opportunity.message && <p className={styles.intro}>{opportunity.message}</p>}

      {opportunity.deliverables && (
        <p className={styles.deliverables}>
          <strong>Deliverables:</strong> {opportunity.deliverables}
        </p>
      )}

      <div className={styles.badgeRow}>
        {opportunity.contentFormat?.map((f) => (
          <span key={f} className={styles.badge}>
            {CONTENT_FORMAT_LABELS[f]}
          </span>
        ))}
        {opportunity.requiredPlatform?.map((p) => (
          <span key={p} className={styles.badge}>
            {PLATFORM_LABELS[p]}
          </span>
        ))}
        {opportunity.deadline && <span className={styles.badge}>Due {formatDate(opportunity.deadline)}</span>}
        {opportunity.estimatedPay && <span className={`${styles.badge} ${styles.badgePay}`}>{opportunity.estimatedPay}</span>}
      </div>

      <div className={styles.cardFoot}>
        <span className={styles.viewLink}>{opportunity.applicationStatus ? 'View details' : 'View & apply'} &rarr;</span>
      </div>
    </Link>
  );
}

export default function OpportunitiesList({ opportunities }: { opportunities: OpportunityView[] }) {
  if (opportunities.length === 0) {
    return <p className={creatorStyles.groupHint}>No open opportunities right now — check back soon.</p>;
  }

  return (
    <div className={styles.grid}>
      {opportunities.map((o) => (
        <OpportunityCard key={o.briefId} opportunity={o} />
      ))}
    </div>
  );
}
