import type { BriefReviewStatus } from '@/lib/database.types';
import { pieceLabel, pieceSlots, slotOf, videoFor, videoSummary, type ShortlistEntry } from '@/lib/journeyStage';

/**
 * "What do I do now?" for the creator and brand portals, worked out from
 * the same fields the stage labels read. Pure, with no server-only
 * imports, so client components can call it and it can be unit tested.
 *
 * Every screen that tells someone what to do next (the home's next-step
 * card, each campaign card, each brief row) goes through here, so the
 * answer is the same wherever they look.
 */
export interface NextStep {
  title: string;
  detail: string;
  /** True when the next move is theirs, false when they are waiting on
   *  BCN. Drives the "needs your action" counts and the card's emphasis. */
  needsYou: boolean;
}

type CreatorCampaign = Pick<ShortlistEntry, 'journey' | 'deliverables'> & {
  invoice?: { sentBack?: { reason: string | null } | null };
};

/** One campaign, from the creator's side. Follows the order the creator's
 *  campaign card unlocks things in: agreement, then script, then video. */
export function creatorNextStep({ journey, deliverables, invoice }: CreatorCampaign): NextStep {
  const videos = videoSummary(deliverables);
  const many = videos.expected > 1;
  // The first video slot with nothing sent yet.
  const nextSlot = pieceSlots(deliverables).find((n) => !videoFor(deliverables, n));

  if (journey.paymentCompletedAt) {
    return { title: 'All done', detail: 'This campaign is complete and paid.', needsYou: false };
  }
  if (journey.completedAt && invoice?.sentBack) {
    const why = invoice.sentBack.reason?.trim().replace(/[.\s]+$/, '');
    return {
      title: 'Your invoice was sent back',
      detail: `${why ? `BCN says: ${why}. ` : ''}Open Earnings, then Invoices, to correct it and send it again.`,
      needsYou: true,
    };
  }
  if (journey.completedAt) {
    return {
      title: 'Campaign complete',
      detail: 'Your work is approved. BCN pays within 15 days of your invoice.',
      needsYou: false,
    };
  }
  if (!journey.mouReceivedAt) {
    if (!journey.mouSentAt) {
      return {
        title: 'Your agreement is on its way',
        detail: 'BCN is preparing your campaign agreement. It will appear here to sign.',
        needsYou: false,
      };
    }
    if (journey.signedMouUploadedAt) {
      return {
        title: 'BCN is checking your signed agreement',
        detail: 'Your script appears here once BCN accepts it.',
        needsYou: false,
      };
    }
    if (journey.signedMouFeedback) {
      return {
        title: 'Upload your signed agreement again',
        detail: `BCN needs a new signed copy: ${journey.signedMouFeedback}`,
        needsYou: true,
      };
    }
    return {
      title: 'Sign and upload your agreement',
      detail: 'Read it, sign it and send back the signed copy.',
      needsYou: true,
    };
  }
  const reshoot = deliverables.videos.find((v) => v.status === 'rejected');
  if (reshoot) {
    return {
      title: 'Make the changes and resubmit',
      detail: `BCN asked for changes on ${many ? pieceLabel(deliverables, slotOf(reshoot)) : `your ${pieceLabel(deliverables, slotOf(reshoot)).toLowerCase()}`}. Read the note, then send a new link.`,
      needsYou: true,
    };
  }
  if (videos.allApproved) {
    return {
      title: many ? 'All your work is approved' : `${pieceLabel(deliverables, slotOf(deliverables.videos[0]))} approved`,
      detail: 'Your invoice is made for you. Check and send it under Earnings, Invoices.',
      needsYou: false,
    };
  }
  if (deliverables.scripts.some((x) => x.status === 'approved') && nextSlot) {
    return {
      title: many ? `Make and send ${pieceLabel(deliverables, nextSlot)}` : `Make and send your ${pieceLabel(deliverables, nextSlot).toLowerCase()}`,
      detail:
        journey.shippingStatus === 'not_shipped'
          ? `Your script is ready. If there is a product, start once it reaches you. Upload your work (Drive, or YouTube unlisted) and paste the link here.${many ? ` You have ${videos.expected} to send, each on its own.` : ''}`
          : `Your script is ready. Upload your work (Drive, or YouTube unlisted) and paste the link here.${many ? ` You have ${videos.expected} to send, each on its own.` : ''}`,
      needsYou: true,
    };
  }
  if (videos.submitted > 0) {
    return {
      title: many ? 'Your work is in review' : `${pieceLabel(deliverables, slotOf(deliverables.videos[0]))} in review`,
      detail: 'BCN is reviewing it. You get an email with the result.',
      needsYou: false,
    };
  }
  return {
    title: 'Your script is on its way',
    detail: 'BCN is writing your script. It will appear here as soon as it is ready.',
    needsYou: false,
  };
}

/** The one campaign to point a creator at first: anything that needs them,
 *  in the order the creator sees the campaigns, else the first one. */
export function mostUrgent<T>(items: T[], stepOf: (item: T) => NextStep): T | null {
  return items.find((item) => stepOf(item).needsYou) ?? items[0] ?? null;
}

type BrandBrief = {
  review_status: BriefReviewStatus;
  origin: string;
  /** How many creators the brief asked for, when it says. */
  creators_needed?: number | null;
};
type BrandCreator = Pick<ShortlistEntry, 'decision' | 'journey' | 'deliverables'>;

export type ProgressState = 'done' | 'current' | 'pending';

export interface BriefProgress {
  /** Four steps for the brief as a whole: Brief approved, Creators picked,
   *  Videos approved, Campaign complete. The last three carry a count. */
  steps: { label: string; state: ProgressState; count?: { done: number; of: number } }[];
  /** The current step in one line, for the brief's header and the home. */
  status: string;
  /** 0 to 1: finished steps, plus the share of the current one. */
  fraction: number;
}

/** Four steps a brand recognises for the whole brief, the first one not
 *  finished being the current one. Creators picked counts against the
 *  number the brief asked for (or is done once anyone is on it, when it
 *  didn't say); Videos approved and Campaign complete count the creators
 *  working (decision 'accepted'), one tracked video each. A creator who is
 *  complete counts as through Videos approved too. */
export function brandBriefProgress(brief: BrandBrief, shortlist: BrandCreator[]): BriefProgress {
  const working = shortlist.filter((s) => s.decision === 'accepted');
  const of = working.length;
  const needed = brief.creators_needed ?? null;
  // The brand's view ends at videos approved: BCN's own wrap-up (marking
  // creators done, paying them) isn't theirs to track. A creator BCN marked
  // done counts as having their videos in.
  const videos = working.filter((s) => s.journey.completedAt || videoSummary(s.deliverables).allApproved).length;

  const approved = !(brief.origin === 'brand' && brief.review_status !== 'approved');
  const allComplete = of > 0 && videos === of;
  const stages: { label: string; done: boolean; count?: { done: number; of: number } }[] = [
    { label: 'Brief approved', done: approved },
    {
      label: 'Creators picked',
      done: of > 0 && (needed === null || of >= needed || allComplete),
      count: needed !== null ? { done: Math.min(of, needed), of: needed } : undefined,
    },
    { label: 'Videos approved', done: allComplete, count: of > 0 ? { done: videos, of } : undefined },
  ];

  const current = stages.findIndex((stage) => !stage.done);
  const steps = stages.map(({ label, done, count }, i) => ({
    label,
    state: done ? ('done' as const) : i === current ? ('current' as const) : ('pending' as const),
    ...(count && { count }),
  }));

  let status: string;
  if (current === -1) status = 'All videos approved';
  else if (current === 0)
    status =
      brief.review_status === 'draft'
        ? 'Draft · not sent to BCN yet'
        : brief.review_status === 'declined'
          ? 'BCN could not take this brief on'
          : 'Waiting on BCN to review your brief';
  else if (current === 1)
    status =
      of === 0 || needed === null
        ? 'BCN is picking creators for this brief'
        : `BCN is picking creators · ${of} of ${needed} picked`;
  else status = `Videos in production · ${videos} of ${of} approved`;

  const count = current === -1 ? undefined : steps[current].count;
  const partial = count ? count.done / count.of : 0;
  const fraction = current === -1 ? 1 : (current + partial) / stages.length;

  return { steps, status, fraction };
}

/** One brief's state in a line, from the brand's side. */
export function brandBriefStatus(brief: BrandBrief, shortlist: BrandCreator[]): string {
  return brandBriefProgress(brief, shortlist).status;
}

/** The brand home's single next step, most pressing first. */
export function brandNextStep({
  briefCount,
  pendingApprovals,
  briefsInReview,
  drafts = 0,
}: {
  briefCount: number;
  pendingApprovals: number;
  briefsInReview: number;
  /** Briefs the brand saved but hasn't sent to BCN (migration 0043). */
  drafts?: number;
}): NextStep {
  if (pendingApprovals > 0) {
    return {
      title: `${pendingApprovals} ${pendingApprovals === 1 ? 'item is' : 'items are'} waiting for your approval`,
      detail: 'BCN has shared a script or video with you. Open it, then approve it or ask for changes.',
      needsYou: true,
    };
  }
  if (drafts > 0) {
    return {
      title: drafts === 1 ? 'Finish your draft brief' : `Finish your ${drafts} draft briefs`,
      detail: 'Saved but not sent. Open it under Briefs → Drafts, check it, and send it to BCN.',
      needsYou: true,
    };
  }
  if (briefCount === 0) {
    return {
      title: 'Create your first brief',
      detail: 'Tell us the product, the audience and the deadline. BCN reviews it, picks creators and keeps you posted here.',
      needsYou: true,
    };
  }
  if (briefsInReview > 0) {
    return {
      title: 'BCN is reviewing your brief',
      detail: 'Nothing to do yet. Once it is approved, the creators working on it will show up under Briefs.',
      needsYou: false,
    };
  }
  return {
    title: 'You are all caught up',
    detail: 'Nothing needs you right now. When a script or video is ready for your sign-off, it will show up here.',
    needsYou: false,
  };
}

/** Which tab of the brand's Briefs page a brief belongs to. */
export function brandBriefPhase(
  brief: BrandBrief,
  shortlist: Pick<ShortlistEntry, 'decision' | 'journey' | 'deliverables'>[]
): 'draft' | 'with_bcn' | 'active' | 'finished' {
  if (brief.review_status === 'draft') return 'draft';
  if (brief.origin === 'brand' && brief.review_status !== 'approved') return 'with_bcn';
  const working = shortlist.filter((s) => s.decision === 'accepted');
  // Finished for the brand once every video is approved, not when BCN
  // marks creators done (its own wrap-up, which brands don't see).
  if (working.length > 0 && working.every((s) => s.journey.completedAt || videoSummary(s.deliverables).allApproved)) {
    return 'finished';
  }
  return 'active';
}

export type AdminBriefStatusKey = 'request' | 'declined' | 'published' | 'closed' | 'unpublished';

/** Where a brief stands for BCN, in one label: a brand's request waiting
 *  for review (or declined), then whether it is published to creators
 *  (open in Find work). A brief that is not open but already has creators
 *  working on it reads as closed, not as never published. Also what the
 *  admin Briefs tabs group by. */
export function adminBriefStatus(
  brief: { origin: string; review_status: BriefReviewStatus; open_for_applications: boolean },
  acceptedCount: number
): { key: AdminBriefStatusKey; label: string } {
  if (brief.origin === 'brand' && brief.review_status === 'pending') return { key: 'request', label: 'New request' };
  if (brief.origin === 'brand' && brief.review_status === 'declined') return { key: 'declined', label: 'Declined' };
  if (brief.open_for_applications) return { key: 'published', label: 'Published' };
  if (acceptedCount > 0) return { key: 'closed', label: 'Closed' };
  return { key: 'unpublished', label: 'Not published' };
}
