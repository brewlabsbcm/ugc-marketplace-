import { describe, expect, it } from 'vitest';
import type { CreatorJourney, CreatorDeliverables } from '@/lib/journeyStage';
import type { Deliverable } from '@/lib/types';
import {
  adminBriefStatus,
  brandBriefPhase,
  brandBriefProgress,
  brandBriefStatus,
  brandNextStep,
  creatorNextStep,
  mostUrgent,
} from './nextStep';

const journey = (overrides: Partial<CreatorJourney> = {}): CreatorJourney => ({
  commercialRate: null,
  commercialNotes: null,
  commercialsAgreedAt: null,
  mouLink: null,
  mouHasFile: false,
  mouSentAt: null,
  signedMouUploadedAt: null,
  hasSignedMou: false,
  signedMouLink: null,
  signedMouFeedback: null,
  mouReceivedAt: null,
  finalizedAt: null,
  shippingStatus: 'not_shipped',
  shippingTracking: null,
  shippedAt: null,
  deliveredAt: null,
  completedAt: null,
  paymentCompletedAt: null,
  videoDueDate: null,
  ...overrides,
});

const deliverable = (status: Deliverable['status'], type: Deliverable['type'] = 'video') =>
  ({ status, type, slot: 1 }) as Deliverable;
/** One script and/or one video, as most briefs have. */
const dv = (script: Deliverable | null, video: Deliverable | null, videosExpected = 1): CreatorDeliverables => ({
  scripts: script ? [{ ...script, type: 'script' }] : [],
  videos: video ? [video] : [],
  videosExpected,
});
const none: CreatorDeliverables = dv(null, null);
const signed = journey({ mouSentAt: '2026-10-01', mouReceivedAt: '2026-10-02' });

describe('creatorNextStep', () => {
  it('waits on BCN before the agreement is sent', () => {
    const step = creatorNextStep({ journey: journey(), deliverables: none });
    expect(step.needsYou).toBe(false);
    expect(step.title).toMatch(/agreement/i);
  });

  it('asks the creator to sign and upload once the agreement is sent', () => {
    const step = creatorNextStep({ journey: journey({ mouSentAt: '2026-10-01' }), deliverables: none });
    expect(step).toMatchObject({ title: 'Sign and upload your agreement', needsYou: true });
  });

  it('waits on BCN while it checks the signed copy', () => {
    const step = creatorNextStep({
      journey: journey({ mouSentAt: '2026-10-01', signedMouUploadedAt: '2026-10-02', hasSignedMou: true }),
      deliverables: none,
    });
    expect(step).toMatchObject({ title: 'BCN is checking your signed agreement', needsYou: false });
  });

  it("asks again, with BCN's note, when a new signed copy is needed", () => {
    const step = creatorNextStep({
      journey: journey({ mouSentAt: '2026-10-01', hasSignedMou: true, signedMouFeedback: 'Page 2 is unsigned.' }),
      deliverables: none,
    });
    expect(step.needsYou).toBe(true);
    expect(step.detail).toContain('Page 2 is unsigned.');
  });

  it('waits for the script after signing', () => {
    expect(creatorNextStep({ journey: signed, deliverables: none }).needsYou).toBe(false);
  });

  it('asks for the video once the script is shared', () => {
    const step = creatorNextStep({ journey: signed, deliverables: dv(deliverable('approved'), null) });
    expect(step).toMatchObject({ title: 'Make and send your video', needsYou: true });
    expect(step.detail).toMatch(/once it reaches you/);
  });

  it('drops the wait-for-the-product note once it has shipped', () => {
    const step = creatorNextStep({
      journey: journey({ ...signed, shippingStatus: 'shipped' }),
      deliverables: dv(deliverable('approved'), null),
    });
    expect(step.detail).not.toMatch(/once it reaches you/);
  });

  it('waits while the video is in review', () => {
    const step = creatorNextStep({
      journey: signed,
      deliverables: dv(deliverable('approved'), deliverable('pending_admin')),
    });
    expect(step.needsYou).toBe(false);
  });

  it('asks for a resubmission when changes are requested', () => {
    const step = creatorNextStep({
      journey: signed,
      deliverables: dv(deliverable('approved'), deliverable('rejected')),
    });
    expect(step.needsYou).toBe(true);
  });

  it('is done once paid, whatever else is set', () => {
    const step = creatorNextStep({
      journey: journey({ ...signed, completedAt: '2026-10-09', paymentCompletedAt: '2026-10-20' }),
      deliverables: dv(deliverable('approved'), deliverable('approved')),
    });
    expect(step).toMatchObject({ title: 'All done', needsYou: false });
  });
});

describe('mostUrgent', () => {
  const steps = { a: false, b: true, c: true };
  const stepOf = (key: keyof typeof steps) => ({ title: key, detail: '', needsYou: steps[key] });

  it('picks the first item that needs the person', () => {
    expect(mostUrgent<keyof typeof steps>(['a', 'b', 'c'], stepOf)).toBe('b');
  });

  it('falls back to the first item, or null for none', () => {
    expect(mostUrgent<keyof typeof steps>(['a'], stepOf)).toBe('a');
    expect(mostUrgent([], stepOf)).toBeNull();
  });
});

describe('brandBriefStatus', () => {
  const brief = { review_status: 'approved' as const, origin: 'admin' };
  const at = (overrides: Partial<CreatorJourney>, video: Deliverable['status'] | null = null) => ({
    decision: 'accepted' as const,
    journey: journey(overrides),
    deliverables: dv(null, video ? deliverable(video) : null),
  });

  it('says when BCN is still reviewing, or declined, a brand-submitted brief', () => {
    expect(brandBriefStatus({ review_status: 'pending', origin: 'brand' }, [])).toBe(
      'Waiting on BCN to review your brief'
    );
    expect(brandBriefStatus({ review_status: 'declined', origin: 'brand' }, [])).toBe(
      'BCN could not take this brief on'
    );
  });

  it('says BCN is casting when nobody is working yet', () => {
    expect(brandBriefStatus(brief, [{ ...at({}), decision: 'rejected' }])).toBe(
      'BCN is picking creators for this brief'
    );
  });

  it('names the step the project is on, with how far it has got', () => {
    expect(brandBriefStatus({ ...brief, creators_needed: 5 }, [at({}), at({})])).toBe(
      'BCN is picking creators · 2 of 5 picked'
    );
    expect(brandBriefStatus(brief, [at({}, 'approved'), at({})])).toBe('Videos in production · 1 of 2 approved');
    expect(brandBriefStatus(brief, [at({ completedAt: '1' }), at({}, 'approved')])).toBe('All videos approved');
    expect(brandBriefStatus(brief, [at({ completedAt: '1' }), at({ completedAt: '2' })])).toBe('All videos approved');
  });
});

describe('brandNextStep', () => {
  it('puts pending approvals first', () => {
    expect(brandNextStep({ briefCount: 0, pendingApprovals: 2, briefsInReview: 1 })).toMatchObject({
      title: '2 items are waiting for your approval',
      needsYou: true,
    });
  });

  it('asks a new brand to create a brief', () => {
    expect(brandNextStep({ briefCount: 0, pendingApprovals: 0, briefsInReview: 0 }).title).toBe(
      'Create your first brief'
    );
  });

  it('waits on BCN while a brief is in review, then is caught up', () => {
    expect(brandNextStep({ briefCount: 1, pendingApprovals: 0, briefsInReview: 1 }).needsYou).toBe(false);
    expect(brandNextStep({ briefCount: 1, pendingApprovals: 0, briefsInReview: 0 }).title).toBe(
      'You are all caught up'
    );
  });
});

describe('brandBriefProgress', () => {
  const brief = { review_status: 'approved' as const, origin: 'admin' };
  const states = (shortlist: Parameters<typeof brandBriefProgress>[1], creatorsNeeded: number | null = null) =>
    brandBriefProgress({ ...brief, creators_needed: creatorsNeeded }, shortlist).steps.map(
      (s) => `${s.label}:${s.state}${s.count ? ` ${s.count.done}/${s.count.of}` : ''}`
    );
  const creator = (overrides: Partial<CreatorJourney>, video: Deliverable['status'] | null = null) => ({
    decision: 'accepted' as const,
    journey: journey(overrides),
    deliverables: dv(null, video ? deliverable(video) : null),
  });

  it('starts on creators once the brief is approved', () => {
    expect(states([])).toEqual([
      'Brief approved:done',
      'Creators picked:current',
      'Videos approved:pending',
    ]);
    expect(brandBriefProgress(brief, []).fraction).toBeCloseTo(1 / 3);
  });

  it('counts creators against the number the brief asked for', () => {
    expect(states([creator({}), creator({})], 5)).toEqual([
      'Brief approved:done',
      'Creators picked:current 2/5',
      'Videos approved:pending 0/2',
    ]);
    expect(brandBriefProgress({ ...brief, creators_needed: 5 }, [creator({}), creator({})]).fraction).toBeCloseTo(
      (1 + 2 / 5) / 3
    );
  });

  it('moves on to videos once every creator asked for is picked', () => {
    expect(states([creator({}, 'approved'), creator({})], 2)).toEqual([
      'Brief approved:done',
      'Creators picked:done 2/2',
      'Videos approved:current 1/2',
    ]);
  });

  it('treats a completed creator as through every step', () => {
    const progress = brandBriefProgress(brief, [creator({ completedAt: '1' })]);
    expect(progress.steps.every((s) => s.state === 'done')).toBe(true);
    expect(progress.fraction).toBe(1);
  });
});

describe('brandBriefPhase', () => {
  const approved = { review_status: 'approved' as const, origin: 'admin' };
  it('sorts briefs into with BCN, active and finished', () => {
    expect(brandBriefPhase({ review_status: 'pending', origin: 'brand' }, [])).toBe('with_bcn');
    expect(brandBriefPhase(approved, [])).toBe('active');
    expect(
      brandBriefPhase(approved, [{ decision: 'accepted', journey: journey({ completedAt: '1' }), deliverables: none }])
    ).toBe('finished');
    expect(
      brandBriefPhase(approved, [{ decision: 'accepted', journey: journey(), deliverables: dv(null, deliverable('approved')) }])
    ).toBe('finished');
    expect(
      brandBriefPhase(approved, [
        { decision: 'accepted', journey: journey({ completedAt: '1' }), deliverables: none },
        { decision: 'accepted', journey: journey(), deliverables: none },
      ])
    ).toBe('active');
  });
});

describe('adminBriefStatus', () => {
  type AdminBrief = Parameters<typeof adminBriefStatus>[0];
  const brief = (over: Partial<AdminBrief>): AdminBrief => ({
    origin: 'brand',
    review_status: 'approved',
    open_for_applications: false,
    ...over,
  });

  it('shows a pending brand brief as a new request', () => {
    expect(adminBriefStatus(brief({ review_status: 'pending' }), 0).label).toBe('New request');
  });

  it('shows a declined brand brief as declined', () => {
    expect(adminBriefStatus(brief({ review_status: 'declined' }), 0).key).toBe('declined');
  });

  it('is published once it is open in Find work', () => {
    expect(adminBriefStatus(brief({ open_for_applications: true }), 0).label).toBe('Published');
  });

  it('reads as closed, not unpublished, when creators are already on it', () => {
    expect(adminBriefStatus(brief({}), 2).label).toBe('Closed');
  });

  it('is not published when approved, closed and nobody is on it yet', () => {
    expect(adminBriefStatus(brief({}), 0).label).toBe('Not published');
  });

  it('ignores review status on a brief BCN made itself', () => {
    const own = brief({ origin: 'admin', review_status: 'pending', open_for_applications: true });
    expect(adminBriefStatus(own, 0).key).toBe('published');
  });
});

describe('brand drafts', () => {
  const draft = { origin: 'brand', review_status: 'draft' as const, creators_needed: 3 };

  it('puts a draft in its own tab, not with BCN', () => {
    expect(brandBriefPhase(draft, [])).toBe('draft');
  });

  it('says a draft has not been sent', () => {
    expect(brandBriefStatus(draft, [])).toBe('Draft · not sent to BCN yet');
  });

  it('asks the brand to finish a draft before anything but approvals', () => {
    expect(brandNextStep({ briefCount: 1, pendingApprovals: 0, briefsInReview: 0, drafts: 1 }).title).toBe(
      'Finish your draft brief'
    );
    expect(brandNextStep({ briefCount: 1, pendingApprovals: 2, briefsInReview: 0, drafts: 1 }).needsYou).toBe(true);
  });
});

describe('a sent-back invoice', () => {
  const done = journey({ completedAt: '2026-12-01' });

  it('is the creator\u2019s next job, with the reason', () => {
    const step = creatorNextStep({ journey: done, deliverables: none, invoice: { sentBack: { reason: 'Use the MK series.' } } });
    expect(step.title).toBe('Your invoice was sent back');
    expect(step.detail).toContain('BCN says: Use the MK series. ');
    expect(step.needsYou).toBe(true);
  });

  it('says nothing once paid, or when nothing was sent back', () => {
    expect(creatorNextStep({ journey: journey({ completedAt: '2026-12-01', paymentCompletedAt: '2026-12-02' }), deliverables: none, invoice: { sentBack: { reason: null } } }).title).toBe('All done');
    expect(creatorNextStep({ journey: done, deliverables: none, invoice: { sentBack: null } }).title).toBe('Campaign complete');
  });
});
