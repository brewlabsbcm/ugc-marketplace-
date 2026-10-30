import type { CreatorCategoryTag } from '@/lib/data/admin';
import type { BriefApproval, BriefDecision, Deliverable, ShippingAddress, ShippingStatus } from '@/lib/types';
import type { Tone } from '@/components/shared/StatusPill';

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
  /** BCN uploaded the agreement as a file (download through
   *  /api/agreements/…/agreement), rather than or as well as `mouLink`. */
  mouHasFile: boolean;
  mouSentAt: string | null;
  /** The creator's signed copy, waiting for BCN to accept it. Cleared when
   *  BCN asks for a new one. */
  signedMouUploadedAt: string | null;
  /** A signed copy is on file (download through …/signed). */
  hasSignedMou: boolean;
  /** BCN's note when it asked the creator to upload the signed copy again. */
  signedMouFeedback: string | null;
  /** Set when BCN accepts the signed copy (or records one signed elsewhere). */
  mouReceivedAt: string | null;
  finalizedAt: string | null;
  shippingStatus: ShippingStatus;
  shippingTracking: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  /** A tracker only — no amount, no method, nothing resembling the removed
   *  payout-details feature (migration 0018). Admin stamps this once a
   *  creator has actually been paid outside the platform, same as every
   *  other externally-happening stage here. The real last milestone. */
  paymentCompletedAt: string | null;
  /** When this creator's video is due (migration 0042); null if unset. */
  videoDueDate: string | null;
}

export interface ShortlistEntry {
  creatorId: string;
  fullName: string;
  categories: CreatorCategoryTag[];
  instagramHandle: string | null;
  instagramFollowers: number | null;
  city: string;
  sampleLinks: string[];
  contentStyles: string[];
  languages: string[];
  rateBand: string;
  decision: BriefDecision;
  decidedAt: string | null;
  deliverables: CreatorDeliverables;
  journey: CreatorJourney;
  /** Admin-only, same reasoning as `rateBand` — null on a brand's own read
   *  of this shortlist (see getShortlist's `includePricing` gate). */
  shippingAddress: ShippingAddress | null;
  /** Every "sent to brand for approval" request raised from this creator's
   *  journey rows, newest first — admin-only (same gate as above); the
   *  brand's own equivalent view is the dedicated Approvals tab, not this
   *  shortlist. */
  approvals: BriefApproval[];
}

/**
 * One human-readable "where is this creator right now," walked backwards
 * from the furthest-completed stage, in plain words for whoever is
 * reading: the creator (`forCreator`) or the brand (the default). No BCN
 * vocabulary (MOU, commercials, "finalized", "admin review") reaches
 * either. Pure and presentation-facing — the caller supplies whether the
 * brief itself has been shared, since that lives on the brief, not the
 * shortlist row. Admin tracks the same fields through deriveChecklist and
 * its own journey rows, not this.
 */
export function deriveJourneyStage(
  entry: Pick<ShortlistEntry, 'decision' | 'journey' | 'deliverables'>,
  briefShared: boolean,
  forCreator = false
): string {
  const { decision, journey, deliverables } = entry;

  if (journey.paymentCompletedAt) return 'Payment done';
  if (journey.completedAt) return 'Completed';

  if (deliverables.video) {
    if (deliverables.video.status === 'approved') return 'Video approved';
    if (deliverables.video.status === 'rejected') return forCreator ? 'Changes requested' : 'Video being reworked';
    return forCreator ? 'Video in review' : 'Video in BCN review';
  }
  // A script has no review state of its own — admin shares it straight to
  // the creator, so its mere existence means the creator is clear to shoot.
  if (deliverables.script) return forCreator ? 'Script ready to shoot' : 'Creator is shooting';

  if (journey.deliveredAt) return 'Product delivered';
  if (journey.shippedAt) return forCreator ? 'Product received' : 'Product on its way';
  if (journey.finalizedAt) return forCreator ? 'Agreement signed' : 'Creator confirmed';
  // Commercials and MOU are admin's own granular tracking; the creator and
  // the brand each get one plain phrase for where that process is.
  if (journey.mouReceivedAt) return 'Agreement signed';
  if (journey.mouSentAt) {
    if (journey.signedMouUploadedAt) return forCreator ? 'Signed copy with BCN' : 'Creator signed, BCN checking';
    return forCreator ? 'Agreement waiting for your signature' : 'Agreement sent to creator';
  }
  if (journey.commercialsAgreedAt) return forCreator ? 'Agreement being prepared' : 'Agreeing terms with creator';

  // A creator only ever sees briefs they're already accepted on (RLS scopes
  // `briefs` to decision='accepted' rows), so the earlier stages below are
  // unreachable from a creator's own view.
  if (decision === 'accepted') return forCreator ? 'Accepted' : 'Creator selected';
  if (decision === 'rejected') return 'Not selected';
  if (briefShared) return 'Shared with you';
  return 'Shortlisted';
}

/** A `deriveJourneyStage` result has no DB status value of its own for
 *  `StatusPill` to infer a tone from (it's a free-text sentence) — this
 *  maps it to one directly, passed via `StatusPill`'s `tone` prop. */
export function stageTone(stage: string): Tone {
  if (stage === 'Changes requested' || stage === 'Not selected') return 'danger';
  if (stage === 'Script ready to shoot' || stage.includes('waiting for your')) return 'warning';
  if (
    stage === 'Payment done' ||
    stage === 'Completed' ||
    stage === 'Accepted' ||
    stage.includes('approved') ||
    stage.includes('delivered')
  )
    return 'success';
  return 'info';
}

/**
 * The compact "Shortlisted ✓ Brand Approved ✓ Commercials & MOU Agreed ✓
 * ..." row — same underlying fields as deriveJourneyStage, walked as seven
 * discrete milestones in real chronological order instead of one collapsed
 * sentence. The first not-done step is "current"; everything after it is
 * just pending, not yet worth a state of its own.
 *
 * Commercials and MOU are one combined milestone, not two — agreeing
 * commercials is what triggers sending the MOU in the first place, so
 * they're one beat in the real workflow, not two independent ones.
 * "Finalized" (`journey.finalizedAt`) isn't its own milestone here — once
 * commercials and the MOU are both in, the creator is finalized in every
 * way this checklist cares about; admin can still record the explicit
 * finalize timestamp elsewhere, it just isn't a separate visible step.
 *
 * The creator-facing order/wording (`forCreator`) matches the platform-first
 * flow: Shortlisted → Deliverables agreement → Script shared → Product
 * received → Video delivered → Completed → Payment. Admin/brand keep the
 * original order and the separate "Brand approved" step, which is real
 * signal for them (see deriveJourneyStage's forCreator note).
 *
 * "Deliverables agreement" done-ness is the same fact for everyone —
 * admin's commercials/MOU tracking — just labeled differently for the
 * creator. An earlier version gated this behind a creator on-platform
 * acknowledgment step; reverted (migration 0033) since the real Creator
 * Agreement and the MOU process already cover that ground.
 */
export function deriveChecklist(
  entry: Pick<ShortlistEntry, 'decision' | 'journey' | 'deliverables'>,
  forCreator = false
): { label: string; state: 'done' | 'current' | 'pending' }[] {
  const { journey, deliverables } = entry;

  const deliverablesAgreement = {
    label: forCreator ? 'Campaign agreement' : 'Commercials & MOU agreed',
    done: Boolean(journey.commercialsAgreedAt) && Boolean(journey.mouReceivedAt),
  };
  const productShipped = {
    label: forCreator ? 'Product received' : 'Product shipped',
    done: journey.shippingStatus !== 'not_shipped',
  };
  const scriptShared = { label: 'Script shared', done: Boolean(deliverables.script) };
  const videoStep = {
    label: forCreator ? 'Video delivered' : 'Video submitted',
    done: deliverables.video?.status === 'approved',
  };
  const completed = { label: 'Completed', done: Boolean(journey.completedAt) };
  const paymentDone = { label: 'Payment done', done: Boolean(journey.paymentCompletedAt) };

  const sequence = forCreator
    ? [{ label: 'Shortlisted', done: true }, deliverablesAgreement, scriptShared, productShipped, videoStep, completed, paymentDone]
    : [
        { label: 'Shortlisted', done: true },
        { label: 'Brand approved', done: entry.decision === 'accepted' },
        deliverablesAgreement,
        productShipped,
        scriptShared,
        videoStep,
        completed,
        paymentDone,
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
