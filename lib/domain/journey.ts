/**
 * The ordered steps of one creator's job, from the prompt ("Flow" 5 to 11,
 * "Nothing unlocks early"). Every function answers "is this step open, and if
 * not, what must happen first", so the server action can refuse, the database
 * trigger can mirror it, and the screen can show the same words in a locked
 * step. No imports.
 */

export type Gate = { open: true } | { open: false; reason: string };
const open: Gate = { open: true };
const locked = (reason: string): Gate => ({ open: false, reason });

export const MAX_REVISION_ROUNDS = 2;

export interface JourneyState {
  offer: 'none' | 'open' | 'accepted' | 'declined' | 'expired';
  agreementSent: boolean;
  agreementSigned: boolean;
  /** BCN has checked the signed agreement. */
  agreementChecked: boolean;
  dropped: boolean;
  /** The brief sends a product to the creator. */
  needsProduct: boolean;
  productDelivered: boolean;
  /** The creator's own script is written and ready. */
  scriptReady: boolean;
  /** The brief has the script approval switch on. */
  scriptNeedsBrand: boolean;
  scriptBrandApproved: boolean;
  videosTotal: number;
  videosApproved: number;
  bankDetailsOnFile: boolean;
  invoiceSent: boolean;
  paid: boolean;
}

export function canSendAgreement(s: JourneyState): Gate {
  if (s.dropped) return locked('This creator was dropped.');
  if (s.offer !== 'accepted') return locked('The creator has not accepted the offer yet.');
  return open;
}

export function canSignAgreement(s: JourneyState): Gate {
  if (s.dropped) return locked('This creator was dropped.');
  if (!s.agreementSent) return locked('The agreement has not been sent yet.');
  return open;
}

export function canCheckAgreement(s: JourneyState): Gate {
  if (!s.agreementSigned) return locked('Waiting for the creator to sign.');
  return open;
}

/** Product and script run in parallel, both after the agreement is checked. */
export function canStartProduct(s: JourneyState): Gate {
  if (!s.needsProduct) return locked('This brief sends no product.');
  if (!s.agreementChecked) return locked('Unlocks when the agreement is signed and checked.');
  return open;
}

export function canWriteScript(s: JourneyState): Gate {
  if (!s.agreementChecked) return locked('Unlocks when the agreement is signed and checked.');
  return open;
}

/** If the script switch is on, the creator sees the script only after the brand approves it. */
export function creatorCanSeeScript(s: JourneyState): Gate {
  if (!s.scriptReady) return locked('The script is still being written.');
  if (s.scriptNeedsBrand && !s.scriptBrandApproved) return locked('Waiting for the brand to approve the script.');
  return open;
}

/** Video unlocks when the script is ready (and brand-approved if needed) and the product is delivered (if there is one). */
export function canSubmitVideo(s: JourneyState): Gate {
  if (s.dropped) return locked('This creator was dropped.');
  if (!s.agreementChecked) return locked('Unlocks when the agreement is signed and checked.');
  const script = creatorCanSeeScript(s);
  if (!script.open) return locked(script.reason);
  if (s.needsProduct && !s.productDelivered) return locked('Unlocks when the product has been delivered.');
  return open;
}

/** Changes are limited to two rounds. A third needs BCN to allow one more, which is a person's choice. */
export function canAskForChanges(roundsUsed: number, bcnAllowsOneMore: boolean): Gate {
  if (roundsUsed < MAX_REVISION_ROUNDS) return open;
  if (roundsUsed === MAX_REVISION_ROUNDS && bcnAllowsOneMore) return open;
  return locked('Two rounds of changes are used. BCN allows one more, or drops the creator with part payment.');
}

/** Brands only comment on videos. They can never approve one. */
export function brandCanApproveVideo(): Gate {
  return locked('Brands comment on videos. BCN approves them.');
}

/** The invoice unlocks after all of that creator's videos are approved and bank details exist. */
export function canRaiseInvoice(s: JourneyState): Gate {
  if (s.dropped) return locked('This creator was dropped.');
  if (s.videosTotal < 1 || s.videosApproved < s.videosTotal) return locked('Unlocks when all your videos are approved.');
  if (!s.bankDetailsOnFile) return locked('Add your bank details to unlock your invoice.');
  return open;
}

/** Recording a payment needs a sent invoice that is not already paid. */
export function canRecordPayment(s: JourneyState): Gate {
  if (!s.invoiceSent) return locked('There is no invoice to pay yet.');
  if (s.paid) return locked('Already paid.');
  return open;
}

export interface CampaignState {
  creators: { dropped: boolean; paid: boolean; videosTotal: number; videosApproved: number }[];
  /** Offers still waiting for an answer. */
  openOffers: number;
}

/** The brand sees "Delivered" once every active creator's videos are approved. */
export function brandSeesDelivered(c: CampaignState): boolean {
  const active = c.creators.filter((x) => !x.dropped);
  return active.length > 0 && active.every((x) => x.videosTotal > 0 && x.videosApproved >= x.videosTotal);
}

/** BCN closes the campaign only when every creator is paid or dropped and no offer is open. */
export function canCloseCampaign(c: CampaignState): Gate {
  if (c.openOffers > 0) return locked(`${c.openOffers} offer${c.openOffers === 1 ? ' is' : 's are'} still open.`);
  const unpaid = c.creators.filter((x) => !x.dropped && !x.paid).length;
  if (unpaid > 0) return locked(`${unpaid} creator${unpaid === 1 ? ' is' : 's are'} not paid yet.`);
  return open;
}

/** Pausing freezes due dates; resuming is the only way out. Cancelling needs a person. */
export function canResume(status: 'live' | 'paused' | 'completed' | 'cancelled'): Gate {
  return status === 'paused' ? open : locked('Only a paused campaign can be resumed.');
}

/** A creator BCN dropped is off the campaign: only what BCN had already approved still counts. */
export function videoStillCounts(status: string, creatorDropped: boolean): boolean {
  return status === 'approved' || !creatorDropped;
}
