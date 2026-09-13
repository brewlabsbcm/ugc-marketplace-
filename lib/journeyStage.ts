import type { CreatorCategoryTag } from '@/lib/data/admin';
import type { BriefDecision, Deliverable, ShippingStatus } from '@/lib/types';

/**
 * Pure shapes and functions for "where is this creator right now" —
 * deliberately its own module with zero server-only imports (no Supabase
 * client, nothing from lib/supabase/*). lib/data/brief.ts has both this
 * logic AND the actual data-fetching functions (which import `server-only`
 * transitively); a 'use client' component importing even one real value
 * from that file pulls its whole module graph into the client bundle,
 * which is exactly what broke CreatorJourney.tsx and BrandShortlist.tsx —
 * both need deriveJourneyStage/deriveChecklist as real functions, not just
 * the types. Import from here, not from lib/data/brief, in client code.
 */

export interface CreatorDeliverables {
  script: Deliverable | null;
  video: Deliverable | null;
}

/** The part of the campaign lifecycle that happens outside the platform —
 *  commercials, MOU, shipping. Admin just records that it happened; see the
 *  2026-09-09 entry in DECISIONS.md. */
export interface CreatorJourney {
  commercialRate: string | null;
  commercialNotes: string | null;
  commercialsAgreedAt: string | null;
  mouLink: string | null;
  mouSentAt: string | null;
  mouReceivedAt: string | null;
  finalizedAt: string | null;
  shippingStatus: ShippingStatus;
  shippingTracking: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
}

export interface ShortlistEntry {
  creatorId: string;
  fullName: string;
  categories: CreatorCategoryTag[];
  instagramHandle: string | null;
  sampleLinks: string[];
  contentStyles: string[];
  languages: string[];
  rateBand: string;
  decision: BriefDecision;
  decidedAt: string | null;
  deliverables: CreatorDeliverables;
  journey: CreatorJourney;
}

/**
 * One human-readable "where is this creator right now," walked backwards
 * from the furthest-completed stage. Pure and presentation-facing — the
 * caller supplies whether the brief itself has been shared, since that
 * lives on the brief, not the shortlist row. Used for the compact stage
 * badge everywhere this shortlist is rendered (admin's CreatorJourney,
 * the brand's own read-only view of the same thing).
 */
export function deriveJourneyStage(entry: ShortlistEntry, briefShared: boolean): string {
  const { decision, journey, deliverables } = entry;

  if (journey.completedAt) return 'Completed';

  if (deliverables.video) {
    if (deliverables.video.status === 'approved') return 'Video approved';
    if (deliverables.video.status === 'rejected') return 'Video rejected — awaiting resubmission';
    return 'Video: waiting for admin review';
  }
  // A script has no review state of its own — admin shares it straight to
  // the creator, so its mere existence means the creator is clear to shoot.
  if (deliverables.script) return 'Video pending';

  if (journey.deliveredAt) return 'Product delivered';
  if (journey.shippedAt) return 'Product shipped';
  if (journey.finalizedAt) return 'Creator finalized';
  if (journey.mouReceivedAt) return 'MOU received';
  if (journey.mouSentAt) return 'MOU sent';
  if (journey.commercialsAgreedAt) return 'Commercials agreed';

  if (decision === 'accepted') return 'Brand approved';
  if (decision === 'rejected') return 'Brand rejected';
  if (briefShared) return 'Shared — awaiting brand decision';
  return 'Shortlisted';
}

/**
 * The compact "Brand Approved ✓ Commercial ✓ MOU ✓ ..." row — same
 * underlying fields as deriveJourneyStage, walked as seven discrete steps
 * instead of one collapsed sentence. The first not-done step is "current";
 * everything after it is just pending, not yet worth a state of its own.
 */
export function deriveChecklist(
  entry: ShortlistEntry
): { label: string; state: 'done' | 'current' | 'pending' }[] {
  const { journey, deliverables } = entry;

  const sequence = [
    { label: 'Brand approved', done: entry.decision === 'accepted' },
    { label: 'Commercial', done: Boolean(journey.commercialsAgreedAt) },
    { label: 'MOU', done: Boolean(journey.mouReceivedAt) },
    { label: 'Finalized', done: Boolean(journey.finalizedAt) },
    { label: 'Shipping', done: journey.shippingStatus !== 'not_shipped' },
    { label: 'Script', done: Boolean(deliverables.script) },
    { label: 'Video', done: deliverables.video?.status === 'approved' },
  ];

  let currentAssigned = false;
  return sequence.map(({ label, done }) => {
    if (done) return { label, state: 'done' as const };
    if (!currentAssigned) {
      currentAssigned = true;
      return { label, state: 'current' as const };
    }
    return { label, state: 'pending' as const };
  });
}
