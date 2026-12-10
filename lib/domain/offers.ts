/**
 * Offers and asks, from the prompt ("Flow" 5, "Money", "When things go
 * wrong"). An offer has 48 hours to be answered; after that it expires, both
 * sides are told and the slot reopens. This is the only thing that happens
 * automatically. A creator on an open brief applies at the shown total or
 * asks for a different total ONCE, with a reason. BCN accepts, makes a final
 * offer, or passes. A request above the maximum is flagged. No imports.
 */

export const OFFER_HOURS = 48;

export type OfferState = 'open' | 'accepted' | 'declined' | 'expired' | 'withdrawn';

export function offerExpiresAt(sentAt: Date, hours = OFFER_HOURS): Date {
  return new Date(sentAt.getTime() + hours * 3_600_000);
}

/** Whether an open offer has run out. Anything already answered never expires. */
export function offerHasExpired(state: OfferState, expiresAt: Date, now: Date): boolean {
  return state === 'open' && now.getTime() >= expiresAt.getTime();
}

/** Hours left, rounded up, never below zero. */
export function hoursLeft(expiresAt: Date, now: Date): number {
  return Math.max(0, Math.ceil((expiresAt.getTime() - now.getTime()) / 3_600_000));
}

export interface AskState {
  /** How many times this creator has asked for a different total on this brief. */
  asks: number;
  /** BCN has made a final offer: no more asking. */
  finalOfferMade: boolean;
}

export type AskCheck = { ok: true; aboveMaximum: boolean } | { ok: false; reason: string };

/** Whether a creator may ask for a different total, and whether BCN must be warned about it. */
export function checkAsk(args: { state: AskState; shownTotal: number; askedTotal: number; reason: string; maximum: number | null }): AskCheck {
  if (args.state.finalOfferMade) return { ok: false, reason: 'BCN has made a final offer. You can accept or leave it.' };
  if (args.state.asks >= 1) return { ok: false, reason: 'You can ask for a different total once.' };
  if (!Number.isInteger(args.askedTotal) || args.askedTotal < 1) return { ok: false, reason: 'Enter a total in whole rupees.' };
  if (args.askedTotal === args.shownTotal) return { ok: false, reason: 'That is the total already shown. Apply at that total instead.' };
  if (args.reason.trim().length < 5) return { ok: false, reason: 'Give a short reason.' };
  return { ok: true, aboveMaximum: args.maximum !== null && args.askedTotal > args.maximum };
}

export type AskAnswer = 'accept' | 'final_offer' | 'pass';

/** What BCN may answer with. A final offer cannot be above the maximum. */
export function checkAnswer(args: { answer: AskAnswer; askedTotal: number; finalTotal?: number; maximum: number | null }): { ok: true } | { ok: false; reason: string } {
  if (args.answer === 'final_offer') {
    const t = args.finalTotal;
    if (t === undefined || !Number.isInteger(t) || t < 1) return { ok: false, reason: 'Enter the final total.' };
    if (args.maximum !== null && t > args.maximum) return { ok: false, reason: 'A final offer cannot be above the maximum for this brief.' };
  }
  return { ok: true };
}

/** After an offer expires or is declined, the slot is free to fill again. */
export function slotReopens(state: OfferState): boolean {
  return state === 'expired' || state === 'declined' || state === 'withdrawn';
}
