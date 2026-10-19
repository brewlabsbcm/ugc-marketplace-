'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { applyToOpportunity } from '@/app/actions/opportunity';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { formatDate } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import styles from './OpportunityDetail.module.css';
import creatorStyles from './creator.module.css';

export default function OpportunityDetail({ opportunity }: { opportunity: OpportunityView }) {
  const [status, setStatus] = useState(opportunity.applicationStatus);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const apply = () => {
    setError('');
    startTransition(async () => {
      const result = await applyToOpportunity(opportunity.briefId);
      if (!result.ok) setError(result.message);
      else setStatus('pending');
    });
  };

  return (
    <div>
      <div className={styles.header}>
        <BrandAvatar name={opportunity.brandName} size={48} />
        <div>
          <p className={styles.brand}>{opportunity.brandName}</p>
          <h2 className={styles.title}>{opportunity.title}</h2>
        </div>
      </div>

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
      </div>

      <div className={styles.grid}>
        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Objectives</p>
          <p className={styles.body}>{opportunity.message || 'No further detail provided.'}</p>
        </div>

        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Deliverables</p>
          <p className={styles.body}>{opportunity.deliverables || 'Not specified yet — BCN will confirm after you apply.'}</p>
        </div>

        <div className={styles.pairGrid}>
          <div className={creatorStyles.section}>
            <p className={creatorStyles.sectionTitle}>Compensation</p>
            <p className={styles.body}>{opportunity.estimatedPay || 'Discussed after shortlisting.'}</p>
          </div>

          <div className={creatorStyles.section}>
            <p className={creatorStyles.sectionTitle}>Timeline</p>
            <p className={styles.body}>{opportunity.deadline ? formatDate(opportunity.deadline) : 'Flexible / TBD'}</p>
          </div>
        </div>
      </div>

      {error && <p className={creatorStyles.authNoteError}>{error}</p>}

      <div className={styles.ctaBar}>
        {status ? (
          <StatusPill
            status={status}
            label={
              status === 'pending'
                ? "Applied — BCN will follow up if you're shortlisted"
                : status === 'shortlisted'
                  ? 'Shortlisted'
                  : 'Declined'
            }
          />
        ) : (
          <Button variant="primary" onClick={apply} disabled={isPending} block>
            {isPending ? 'Applying…' : 'Apply to This Opportunity'}
          </Button>
        )}
      </div>
    </div>
  );
}
