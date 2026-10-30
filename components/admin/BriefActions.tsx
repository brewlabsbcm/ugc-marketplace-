'use client';

import { useMemo, useState } from 'react';
import CreatorJourney from './CreatorJourney';
import BriefApplicationsList from './BriefApplicationsList';
import ShortlistPicker from './ShortlistPicker';
import BulkSteps from './BulkSteps';
import { adminSetDecision } from '@/app/actions/brief';
import type { CreatorRow } from '@/lib/data/admin';
import type { AdminApplicationRow, ShortlistEntry } from '@/lib/data/brief';
import type { Category, BriefDecision } from '@/lib/types';
import styles from './admin.module.css';

/**
 * Who's on this brief, and every communication action for each of them —
 * send script, send to brand for approval, mark MOU/shipping/payment
 * received, etc. (all inside CreatorJourney). Split out from BriefForm's
 * own fields on purpose: picking a shortlist and editing a brief's title
 * aren't the same action, so they don't share one save button anymore.
 */
export default function BriefActions({
  briefId,
  brandId,
  shortlist,
  approvedCreators,
  categories,
  applications,
  creatorsNeeded,
  openForApplications,
}: {
  briefId: string;
  brandId: string;
  shortlist: ShortlistEntry[];
  approvedCreators: CreatorRow[];
  categories: Category[];
  applications: AdminApplicationRow[];
  creatorsNeeded: number | null;
  openForApplications: boolean;
}) {
  const [decisions, setDecisions] = useState<Record<string, BriefDecision>>(
    Object.fromEntries(shortlist.map((s) => [s.creatorId, s.decision]))
  );

  const overrideDecision = (creatorId: string, decision: BriefDecision) => {
    setDecisions((prev) => ({ ...prev, [creatorId]: decision }));
    void adminSetDecision(briefId, creatorId, decision, brandId);
  };

  // The picker's decision override is local state until the page refreshes
  // — the journey below needs to reflect it live, not the stale prop value.
  const effectiveShortlist = useMemo(
    () => shortlist.map((s) => ({ ...s, decision: decisions[s.creatorId] ?? s.decision })),
    [shortlist, decisions]
  );

  return (
    <div>
      <BriefApplicationsList
        briefId={briefId}
        brandId={brandId}
        applications={applications}
        approvedCreators={approvedCreators}
      />

      <ShortlistPicker
        briefId={briefId}
        brandId={brandId}
        shortlist={shortlist}
        approvedCreators={approvedCreators}
        categories={categories}
        decisions={decisions}
        onDecision={overrideDecision}
        applicantIds={applications.map((a) => a.creatorId)}
        creatorsNeeded={creatorsNeeded}
        openForApplications={openForApplications}
      />

      <BulkSteps
        briefId={briefId}
        brandId={brandId}
        accepted={effectiveShortlist.filter((s) => s.decision === 'accepted')}
      />

      <div className={styles.card}>
        <p className={styles.cardTitle}>
          Creator journey ({effectiveShortlist.filter((s) => s.decision === 'accepted').length})
        </p>
        <CreatorJourney shortlist={effectiveShortlist} brandId={brandId} briefId={briefId} />
      </div>
    </div>
  );
}
