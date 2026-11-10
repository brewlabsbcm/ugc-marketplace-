'use client';

import { useState } from 'react';
import BriefApplicationsList from './BriefApplicationsList';
import ShortlistPicker from './ShortlistPicker';
import PasteCreatorList from './PasteCreatorList';
import { adminSetDecision } from '@/app/actions/brief';
import type { CreatorRow } from '@/lib/data/admin';
import type { AdminApplicationRow, ShortlistEntry } from '@/lib/data/brief';
import type { Category, BriefDecision } from '@/lib/types';

/**
 * Adding creators to a campaign, opened from the Creators tab's "Add
 * creators" button (CampaignSheet): who applied through Find work, a
 * pasted list of handles (a sheet column, straight in), and search by
 * name. Who's already on it is the sheet itself, so the search leaves its
 * own list of them out.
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

  return (
    <div>
      <BriefApplicationsList
        briefId={briefId}
        brandId={brandId}
        applications={applications}
        approvedCreators={approvedCreators}
      />

      <PasteCreatorList briefId={briefId} brandId={brandId} />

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
        compact
      />
    </div>
  );
}
