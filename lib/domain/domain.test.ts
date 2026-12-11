import { videoStillCounts } from './journey';
import { lastFour } from './money';
import { describe, expect, it } from 'vitest';
import {
  adRightsExpiry,
  breakdown,
  cancellationSettlement,
  creatorView,
  exceedsMaximum,
  moneyLinesProblem,
  partPayment,
  type MoneyLines,
} from './money';
import { OFFER_HOURS, checkAnswer, checkAsk, hoursLeft, offerExpiresAt, offerHasExpired, slotReopens } from './offers';
import { canAnswerTransfer, canForceReassign, canRequestTransfer, ownerAfter, transferInTodoOf } from './ownership';
import { addDays, allDueDates, creatorSchedule, currentRow, dueDate, lateness, pausedDaysBetween, scheduleFits } from './schedule';
import {
  brandCanApproveVideo,
  brandSeesDelivered,
  canAskForChanges,
  canCheckAgreement,
  canCloseCampaign,
  canRaiseInvoice,
  canRecordPayment,
  canSendAgreement,
  canStartProduct,
  canSubmitVideo,
  canWriteScript,
  creatorCanSeeScript,
  type JourneyState,
} from './journey';

const lines: MoneyLines = { videos: 3, contentFeePerVideo: 5000, adRightsMonths: 6, adRightsFee: 4000, postingFee: 1000 };

describe('money lines', () => {
  it('adds the three lines into one total', () => {
    expect(breakdown(lines)).toEqual({ content: 15000, adRights: 4000, posting: 1000, total: 20000 });
  });
  it('ignores ad rights that are not ticked', () => {
    expect(breakdown({ ...lines, adRightsMonths: null, adRightsFee: 0 }).total).toBe(16000);
  });
  it('refuses nonsense', () => {
    expect(moneyLinesProblem(lines)).toBeNull();
    expect(moneyLinesProblem({ ...lines, videos: 0 })).toMatch(/video/);
    expect(moneyLinesProblem({ ...lines, contentFeePerVideo: 0 })).toMatch(/content fee/);
    expect(moneyLinesProblem({ ...lines, adRightsMonths: null, adRightsFee: 500 })).toMatch(/no period/);
    expect(moneyLinesProblem({ ...lines, adRightsMonths: 2 as never })).toMatch(/1, 3, 6 or 12/);
    expect(moneyLinesProblem({ ...lines, postingFee: -1 })).toMatch(/whole rupees/);
    expect(moneyLinesProblem({ ...lines, postingFee: 1.5 })).toMatch(/whole rupees/);
  });
  it('flags a total above the maximum only when there is one', () => {
    expect(exceedsMaximum(20001, 20000)).toBe(true);
    expect(exceedsMaximum(20000, 20000)).toBe(false);
    expect(exceedsMaximum(99999999, null)).toBe(false);
  });
  it('the creator view never carries a maximum', () => {
    expect(Object.keys(creatorView(lines)).sort()).toEqual(['adRights', 'adRightsMonths', 'content', 'posting', 'total']);
  });
  it('ad rights expire the same day N months later, clamped to month end', () => {
    expect(adRightsExpiry(new Date('2026-12-09T00:00:00Z'), 3).toISOString().slice(0, 10)).toBe('2027-03-09');
    expect(adRightsExpiry(new Date('2026-08-31T00:00:00Z'), 6).toISOString().slice(0, 10)).toBe('2027-02-28');
    expect(adRightsExpiry(new Date('2026-12-09T00:00:00Z'), 12).toISOString().slice(0, 10)).toBe('2027-12-09');
  });
});

describe('cancellation settlement and part payment', () => {
  it('not signed: nothing', () => {
    expect(cancellationSettlement({ state: 'not_signed', lines }).amount).toBe(0);
  });
  it('signed with no video: nothing, or a small fee capped at the content fee', () => {
    expect(cancellationSettlement({ state: 'signed_no_video', lines }).amount).toBe(0);
    expect(cancellationSettlement({ state: 'signed_no_video', lines, smallFee: 2000 }).amount).toBe(2000);
    expect(cancellationSettlement({ state: 'signed_no_video', lines, smallFee: 999999 }).amount).toBe(15000);
  });
  it('video sent: full content fee, extras only if used', () => {
    expect(cancellationSettlement({ state: 'video_sent', lines }).amount).toBe(15000);
    expect(cancellationSettlement({ state: 'video_sent', lines, adRightsUsed: true }).amount).toBe(19000);
    expect(cancellationSettlement({ state: 'video_sent', lines, adRightsUsed: true, postingDone: true }).amount).toBe(20000);
  });
  it('part payment is a share of the content fee, bounded', () => {
    expect(partPayment(lines, 0.5)).toBe(7500);
    expect(partPayment(lines, 5)).toBe(15000);
    expect(partPayment(lines, -1)).toBe(0);
  });
});

describe('offers: 48 hour expiry', () => {
  const sent = new Date('2026-12-09T10:00:00Z');
  const exp = offerExpiresAt(sent);
  it('lasts 48 hours', () => {
    expect(OFFER_HOURS).toBe(48);
    expect(exp.toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });
  it('expires at 48 hours and not before', () => {
    expect(offerHasExpired('open', exp, new Date('2026-12-11T09:59:59Z'))).toBe(false);
    expect(offerHasExpired('open', exp, new Date('2026-12-11T10:00:00Z'))).toBe(true);
  });
  it('an answered offer never expires', () => {
    for (const s of ['accepted', 'declined', 'expired', 'withdrawn'] as const) {
      expect(offerHasExpired(s, exp, new Date('2027-01-01T00:00:00Z'))).toBe(false);
    }
  });
  it('counts hours left, never negative', () => {
    expect(hoursLeft(exp, new Date('2026-12-10T10:00:00Z'))).toBe(24);
    expect(hoursLeft(exp, new Date('2027-01-01T00:00:00Z'))).toBe(0);
  });
  it('reopens the slot after expiry, decline or withdrawal, not after acceptance', () => {
    expect(slotReopens('expired')).toBe(true);
    expect(slotReopens('declined')).toBe(true);
    expect(slotReopens('accepted')).toBe(false);
    expect(slotReopens('open')).toBe(false);
  });
});

describe('asking for a different total, once', () => {
  const base = { shownTotal: 20000, askedTotal: 24000, reason: 'Two extra shoot days', maximum: 22000 };
  it('allows one ask and flags it above the maximum', () => {
    expect(checkAsk({ ...base, state: { asks: 0, finalOfferMade: false } })).toEqual({ ok: true, aboveMaximum: true });
    expect(checkAsk({ ...base, askedTotal: 21000, state: { asks: 0, finalOfferMade: false } })).toEqual({ ok: true, aboveMaximum: false });
  });
  it('refuses a second ask, an ask after a final offer, no reason, or the same total', () => {
    expect(checkAsk({ ...base, state: { asks: 1, finalOfferMade: false } }).ok).toBe(false);
    expect(checkAsk({ ...base, state: { asks: 0, finalOfferMade: true } }).ok).toBe(false);
    expect(checkAsk({ ...base, reason: 'no', state: { asks: 0, finalOfferMade: false } }).ok).toBe(false);
    expect(checkAsk({ ...base, askedTotal: 20000, state: { asks: 0, finalOfferMade: false } }).ok).toBe(false);
  });
  it('a final offer cannot exceed the maximum', () => {
    expect(checkAnswer({ answer: 'final_offer', askedTotal: 24000, finalTotal: 23000, maximum: 22000 }).ok).toBe(false);
    expect(checkAnswer({ answer: 'final_offer', askedTotal: 24000, finalTotal: 22000, maximum: 22000 }).ok).toBe(true);
    expect(checkAnswer({ answer: 'pass', askedTotal: 24000, maximum: 22000 }).ok).toBe(true);
  });
});

describe('ownership transfer', () => {
  const t = { fromId: 'a', toId: 'b', state: 'pending' as const };
  it('only the owner can ask, and not for themselves or twice', () => {
    expect(canRequestTransfer('a', 'a', 'b', false).ok).toBe(true);
    expect(canRequestTransfer('c', 'a', 'b', false).ok).toBe(false);
    expect(canRequestTransfer('a', 'a', 'a', false).ok).toBe(false);
    expect(canRequestTransfer('a', 'a', 'b', true).ok).toBe(false);
    expect(canRequestTransfer('a', null, 'b', false).ok).toBe(false);
  });
  it('only the receiver accepts or declines; only the sender cancels', () => {
    expect(canAnswerTransfer('b', t, 'accept').ok).toBe(true);
    expect(canAnswerTransfer('a', t, 'accept').ok).toBe(false);
    expect(canAnswerTransfer('a', t, 'cancel').ok).toBe(true);
    expect(canAnswerTransfer('b', t, 'cancel').ok).toBe(false);
    expect(canAnswerTransfer('b', { ...t, state: 'accepted' }, 'accept').ok).toBe(false);
  });
  it('nothing changes until it is accepted', () => {
    expect(ownerAfter('a', t, 'accept')).toBe('b');
    expect(ownerAfter('a', t, 'decline')).toBe('a');
    expect(ownerAfter('a', t, 'cancel')).toBe('a');
    expect(ownerAfter('a', { ...t, state: 'declined' }, 'accept')).toBe('a');
  });
  it('shows in both to-do lists while pending, and nobody else', () => {
    expect(transferInTodoOf('a', t)).toBe(true);
    expect(transferInTodoOf('b', t)).toBe(true);
    expect(transferInTodoOf('c', t)).toBe(false);
    expect(transferInTodoOf('a', { ...t, state: 'accepted' })).toBe(false);
  });
  it('only a Super Admin can reassign without acceptance (to confirm)', () => {
    expect(canForceReassign('super_admin')).toBe(true);
    expect(canForceReassign('executor')).toBe(false);
    expect(canForceReassign('finance_hr')).toBe(false);
  });
});

describe('schedule', () => {
  it('works dates back from the final delivery date, in order', () => {
    const d = allDueDates('2027-01-31');
    expect(d.agreement < d.product).toBe(true);
    expect(d.product < d.script).toBe(true);
    expect(d.script < d.video).toBe(true);
    expect(d.video < '2027-01-31').toBe(true);
    expect(dueDate('video', '2027-01-31')).toBe('2027-01-25');
  });
  it('pause moves every date later by the days paused', () => {
    expect(dueDate('video', '2027-01-31', 5)).toBe('2027-01-30');
    expect(pausedDaysBetween('2026-12-01', '2026-12-08', '2026-12-20')).toBe(7);
    expect(pausedDaysBetween('2026-12-01', null, '2026-12-04')).toBe(3);
  });
  it('reminder the day before, red on the due date, frozen while paused, quiet when done', () => {
    const due = '2026-12-10';
    expect(lateness({ due, today: '2026-12-08', done: false, paused: false })).toBe('ok');
    expect(lateness({ due, today: '2026-12-09', done: false, paused: false })).toBe('reminder');
    expect(lateness({ due, today: '2026-12-10', done: false, paused: false })).toBe('late');
    expect(lateness({ due, today: '2026-12-12', done: false, paused: false })).toBe('late');
    expect(lateness({ due, today: '2026-12-12', done: false, paused: true })).toBe('frozen');
    expect(lateness({ due, today: '2026-12-12', done: true, paused: false })).toBe('done');
  });
  it('refuses a final date too close to start', () => {
    expect(scheduleFits('2027-01-31', '2026-12-09').ok).toBe(true);
    expect(scheduleFits('2026-12-20', '2026-12-09').ok).toBe(false);
  });
  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});

const base: JourneyState = {
  offer: 'accepted', agreementSent: true, agreementSigned: true, agreementChecked: true, dropped: false,
  needsProduct: true, productDelivered: true, scriptReady: true, scriptNeedsBrand: false, scriptBrandApproved: false,
  videosTotal: 3, videosApproved: 3, bankDetailsOnFile: true, invoiceSent: true, paid: false,
};

describe('step ordering: nothing unlocks early', () => {
  it('agreement needs an accepted offer', () => {
    expect(canSendAgreement({ ...base, offer: 'open' }).open).toBe(false);
    expect(canSendAgreement({ ...base, offer: 'expired' }).open).toBe(false);
    expect(canSendAgreement(base).open).toBe(true);
  });
  it('checking needs a signature; product and script need the checked agreement', () => {
    expect(canCheckAgreement({ ...base, agreementSigned: false }).open).toBe(false);
    expect(canStartProduct({ ...base, agreementChecked: false }).open).toBe(false);
    expect(canWriteScript({ ...base, agreementChecked: false }).open).toBe(false);
    expect(canStartProduct({ ...base, needsProduct: false }).open).toBe(false);
  });
  it('the script is hidden until the brand approves it, when that switch is on', () => {
    expect(creatorCanSeeScript({ ...base, scriptNeedsBrand: true }).open).toBe(false);
    expect(creatorCanSeeScript({ ...base, scriptNeedsBrand: true, scriptBrandApproved: true }).open).toBe(true);
    expect(creatorCanSeeScript({ ...base, scriptNeedsBrand: false }).open).toBe(true);
  });
  it('video needs the script ready and the product delivered', () => {
    expect(canSubmitVideo(base).open).toBe(true);
    expect(canSubmitVideo({ ...base, scriptReady: false }).open).toBe(false);
    expect(canSubmitVideo({ ...base, productDelivered: false }).open).toBe(false);
    expect(canSubmitVideo({ ...base, needsProduct: false, productDelivered: false }).open).toBe(true);
    expect(canSubmitVideo({ ...base, scriptNeedsBrand: true }).open).toBe(false);
    expect(canSubmitVideo({ ...base, agreementChecked: false }).open).toBe(false);
    expect(canSubmitVideo({ ...base, dropped: true }).open).toBe(false);
  });
  it('two rounds of changes, a third only if BCN allows one more', () => {
    expect(canAskForChanges(0, false).open).toBe(true);
    expect(canAskForChanges(1, false).open).toBe(true);
    expect(canAskForChanges(2, false).open).toBe(false);
    expect(canAskForChanges(2, true).open).toBe(true);
    expect(canAskForChanges(3, true).open).toBe(false);
  });
  it('a brand can never approve a video', () => {
    expect(brandCanApproveVideo().open).toBe(false);
  });
  it('the invoice needs every video approved and bank details', () => {
    expect(canRaiseInvoice(base).open).toBe(true);
    expect(canRaiseInvoice({ ...base, videosApproved: 2 }).open).toBe(false);
    expect(canRaiseInvoice({ ...base, bankDetailsOnFile: false }).open).toBe(false);
    expect(canRaiseInvoice({ ...base, videosTotal: 0, videosApproved: 0 }).open).toBe(false);
    expect(canRaiseInvoice({ ...base, dropped: true }).open).toBe(false);
  });
  it('a payment needs a sent invoice and is recorded once', () => {
    expect(canRecordPayment(base).open).toBe(true);
    expect(canRecordPayment({ ...base, invoiceSent: false }).open).toBe(false);
    expect(canRecordPayment({ ...base, paid: true }).open).toBe(false);
  });
});

describe('delivered and close', () => {
  it('brand sees Delivered only when every active creator has all videos approved', () => {
    expect(brandSeesDelivered({ creators: [{ dropped: false, paid: false, videosTotal: 2, videosApproved: 2 }], openOffers: 0 })).toBe(true);
    expect(brandSeesDelivered({ creators: [{ dropped: false, paid: false, videosTotal: 2, videosApproved: 1 }], openOffers: 0 })).toBe(false);
    expect(brandSeesDelivered({ creators: [{ dropped: false, paid: false, videosTotal: 2, videosApproved: 2 }, { dropped: true, paid: false, videosTotal: 2, videosApproved: 0 }], openOffers: 0 })).toBe(true);
    expect(brandSeesDelivered({ creators: [], openOffers: 0 })).toBe(false);
  });
  it('close needs everyone paid or dropped and no open offer', () => {
    const ok = { creators: [{ dropped: false, paid: true, videosTotal: 1, videosApproved: 1 }, { dropped: true, paid: false, videosTotal: 1, videosApproved: 0 }], openOffers: 0 };
    expect(canCloseCampaign(ok).open).toBe(true);
    expect(canCloseCampaign({ ...ok, openOffers: 1 }).open).toBe(false);
    expect(canCloseCampaign({ creators: [{ dropped: false, paid: false, videosTotal: 1, videosApproved: 1 }], openOffers: 0 }).open).toBe(false);
  });
});

describe('creatorSchedule', () => {
  const base = { finalDelivery: '2027-03-31', today: '2027-03-01', paused: false, needsProduct: true, done: { agreement: false, product: false, script: false, video: false } };
  it('works each step back from the final date', () => {
    expect(creatorSchedule(base).map((r) => r.due)).toEqual(['2027-03-10', '2027-03-15', '2027-03-19', '2027-03-25']);
  });
  it('leaves out the product when there is none, and adds an extension', () => {
    const rows = creatorSchedule({ ...base, needsProduct: false, extraDays: 5 });
    expect(rows.map((r) => r.step)).toEqual(['agreement', 'script', 'video']);
    expect(rows[0].due).toBe('2027-03-15');
  });
  it('flags the day before and the day itself, and freezes while paused', () => {
    expect(currentRow(creatorSchedule({ ...base, today: '2027-03-09' }))?.state).toBe('reminder');
    expect(currentRow(creatorSchedule({ ...base, today: '2027-03-10' }))?.state).toBe('late');
    expect(currentRow(creatorSchedule({ ...base, today: '2027-03-20', paused: true }))?.state).toBe('frozen');
  });
  it('uses the video date already set, and gives nothing without any date', () => {
    expect(creatorSchedule({ ...base, videoDue: '2027-04-02' }).at(-1)?.due).toBe('2027-04-02');
    expect(creatorSchedule({ ...base, finalDelivery: null })).toEqual([]);
  });
});

describe('what a dropped creator leaves behind', () => {
  it('keeps approved videos and nothing else', () => {
    expect(videoStillCounts('approved', true)).toBe(true);
    expect(videoStillCounts('pending_admin', true)).toBe(false);
    expect(videoStillCounts('rejected', true)).toBe(false);
    expect(videoStillCounts('pending_admin', false)).toBe(true);
  });
});

describe('saved bank numbers', () => {
  it('only ever shows the last four', () => {
    expect(lastFour('123456789012')).toBe('9012');
    expect(lastFour('')).toBe(null);
    expect(lastFour(null)).toBe(null);
  });
});
