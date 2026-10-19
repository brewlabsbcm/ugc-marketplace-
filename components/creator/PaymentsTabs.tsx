'use client';

import { useState } from 'react';
import PayoutDetailsForm from '@/components/creator/PayoutDetailsForm';
import StatusPill from '@/components/shared/StatusPill';
import { formatDate } from '@/lib/utils';
import type { PayoutDetails } from '@/lib/types';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './PaymentsTabs.module.css';
import creatorStyles from './creator.module.css';

type Tab = 'accounts' | 'status';

export default function PaymentsTabs({
  payoutDetails,
  briefs,
}: {
  payoutDetails: PayoutDetails | null;
  briefs: MyBriefView[];
}) {
  const [tab, setTab] = useState<Tab>('accounts');

  return (
    <div>
      <div className={styles.tabGroup} role="tablist" aria-label="Payments">
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'accounts'}
          aria-selected={tab === 'accounts'}
          onClick={() => setTab('accounts')}
        >
          Accounts
        </button>
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'status'}
          aria-selected={tab === 'status'}
          onClick={() => setTab('status')}
        >
          Status
        </button>
      </div>

      {tab === 'accounts' && (
        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Bank details</p>
          <PayoutDetailsForm existing={payoutDetails} />
        </div>
      )}

      {tab === 'status' && (
        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Payment status</p>
          {briefs.length === 0 && (
            <p className={creatorStyles.groupHint}>Nothing to pay out yet — no active campaigns.</p>
          )}
          <div className={creatorStyles.list}>
            {briefs.map((b) => (
              <div key={b.briefId} className={creatorStyles.listItem}>
                <div className={creatorStyles.listItemMain}>
                  <p className={creatorStyles.listItemTitle}>{b.title}</p>
                  <p className={creatorStyles.listItemMeta}>{b.brandName}</p>
                </div>
                {b.journey.paymentCompletedAt ? (
                  <StatusPill status="paid" tone="success" label={`Paid ${formatDate(b.journey.paymentCompletedAt)}`} />
                ) : (
                  <StatusPill status="pending" tone="neutral" label="Pending" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
