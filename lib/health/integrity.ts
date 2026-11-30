import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { HealthCheck, HealthStatus } from '@/lib/data/health';

/**
 * Data that contradicts itself: a deal agreed with no fee, a completed
 * campaign nobody worked on, an offer that reads "open" on a deal already
 * accepted. Each is a record the platform's own rules say can't exist, so any
 * that shows up is either old data from before a rule, or a gap in a rule.
 * Counts only; run on System health, read only.
 *
 * `status`: error = something is wrong now (a person is blocked or money is
 * off), warning = look at it, ok = none.
 */

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function all(table: string, columns = '*'): Promise<Row[]> {
  const admin = createAdminClient();
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table as 'creators').select(columns).range(from, from + 999);
    if (error || !data) return out;
    out.push(...(data as unknown as Row[]));
    if (data.length < 1000) return out;
  }
}

const key = (b: string, c: string) => `${b}:${c}`;
const norm = (e: unknown) => String(e ?? '').trim().toLowerCase();

export async function probeDataIntegrity(): Promise<HealthCheck[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [campaigns, briefs, links, deals, offers, videos, approvals, invoices, payments, agreements, creators, brands, staff, pricing, offerMail] = await Promise.all([
    all('campaigns', 'id, status, due_on'),
    all('briefs', 'id, campaign_id, review_status, open_for_applications, deadline, creators_needed'),
    all('brief_creators', 'brief_id, creator_id, decision, mou_received_at'),
    all('brief_creator_tracking', '*'),
    all('deal_offers', 'brief_id, creator_id, outcome'),
    all('deliverables', 'brief_id, creator_id, type, status'),
    all('brief_approvals', 'status, stage_label'),
    all('invoices', 'id, status, total, campaign_id, creator_id, sent_at'),
    all('payments', 'invoice_id, amount'),
    all('campaign_creators', '*'),
    all('creators', 'id, email, status, auth_user_id'),
    all('brands', 'contact_email'),
    all('staff_accounts', 'email'),
    all('brief_pricing', 'brief_id, creator_pay'),
    createAdminClient()
      .from('email_log')
      .select('creator_id, brief_id, subject, delivered, created_at')
      .gte('created_at', since)
      .not('creator_id', 'is', null)
      .then(({ data }) => (data ?? []) as Row[]),
  ]);
  // Before migration 0057 none of this exists: nothing to check.
  if (!campaigns.length && !deals.length) return [];

  const briefCampaign = new Map(briefs.map((b) => [b.id as string, b.campaign_id as string]));
  // A dropped creator's deal stays on record, but is nobody's work any more.
  const dropped = new Set(agreements.filter((a) => a.dropped_at).map((a) => key(a.campaign_id, a.creator_id)));
  const accepted = deals.filter((t) => t.offer_state === 'accepted' && !dropped.has(key(briefCampaign.get(t.brief_id) ?? '', t.creator_id)));
  const linkOf = new Map(links.map((l) => [key(l.brief_id, l.creator_id), l]));
  const dealOf = new Map(deals.map((t) => [key(t.brief_id, t.creator_id), t]));
  const today = new Date().toISOString().slice(0, 10);

  const out: HealthCheck[] = [];
  const check = (id: string, label: string, rows: unknown[], bad: HealthStatus, fix: string) =>
    out.push({ key: `data:${id}`, group: 'Data', label, status: rows.length ? bad : 'ok', detail: rows.length ? `${rows.length}. ${fix}` : 'None.' });

  check(
    'empty-complete',
    'Completed campaigns nobody worked on',
    campaigns.filter((c) => c.status === 'completed' && !accepted.some((t) => briefCampaign.get(t.brief_id) === c.id)),
    'warning',
    'Reopen it from the campaign page, then cancel it if it was a mistake.'
  );
  check(
    'no-fee',
    'Agreed deals with no fee',
    accepted.filter((t) => ((t.videos ?? 1) > 0 && !t.rate_per_video) || ((t.statics ?? 0) > 0 && !t.rate_per_static)),
    'error',
    'The creator’s invoice would be ₹0. Open the campaign, Briefs, and use Set fee on each.'
  );
  check(
    'no-brief-link',
    'Agreed deals where the creator is not on the brief',
    accepted.filter((t) => linkOf.get(key(t.brief_id, t.creator_id))?.decision !== 'accepted'),
    'error',
    'The creator would never see the brief. Tell the developer: acceptance did not finish.'
  );
  check(
    'no-deal',
    'Creators on a brief with no deal (no fee, no video count)',
    links.filter((l) => l.decision === 'accepted' && !dealOf.has(key(l.brief_id, l.creator_id))),
    'warning',
    'Older brief-by-brief assignments. Send them an offer so there is a fee and a video count.'
  );
  check(
    'stale-offer',
    'Offers that read "open" on a deal that is not open',
    offers.filter((o) => o.outcome === null && !['offered', 'countered'].includes(dealOf.get(key(o.brief_id, o.creator_id))?.offer_state)),
    'warning',
    'A write was lost part way. Tell the developer.'
  );
  check(
    'overdue-offers',
    'Offers past their deadline and still open',
    deals.filter((t) => ['offered', 'countered'].includes(t.offer_state) && t.offer_expires_at && new Date(t.offer_expires_at) < new Date()),
    'warning',
    'The daily job closes these; if it has not run, run it.'
  );
  check(
    'no-agreement-row',
    'Agreed deals with no agreement record',
    accepted.filter((t) => !agreements.some((a) => a.campaign_id === briefCampaign.get(t.brief_id) && a.creator_id === t.creator_id)),
    'error',
    'They cannot invoice. Tell the developer.'
  );
  check(
    'video-without-agreement',
    'Videos sent before the agreement was accepted',
    videos.filter((v) => v.type === 'video' && !linkOf.get(key(v.brief_id, v.creator_id))?.mou_received_at),
    'warning',
    'Common for older work done outside the platform. Record the agreement as received so they can invoice.'
  );
  check(
    'too-many-approved',
    'More approved videos than the deal asked for',
    accepted.filter((t) => videos.filter((v) => v.brief_id === t.brief_id && v.creator_id === t.creator_id && v.type === 'video' && v.status === 'approved').length > (t.videos ?? 1) + (t.statics ?? 0)),
    'warning',
    'Check the deal’s video count.'
  );
  check('old-brand-gate', 'Videos still waiting on a brand (the old flow)', videos.filter((v) => v.status === 'pending_brand'), 'warning', 'BCN approves now: open each and approve it.');
  check('old-video-approvals', 'Old brand video approvals still pending', approvals.filter((a) => a.status === 'pending' && /^video/i.test(a.stage_label)), 'warning', 'They close when BCN approves the video.');
  check('paid-no-payment', 'Invoices marked paid with no payment recorded', invoices.filter((i) => i.status === 'paid' && !payments.some((p) => p.invoice_id === i.id)), 'error', 'Money is off. Tell the developer.');
  check('payment-mismatch', 'Payments that differ from their invoice total', payments.filter((p) => invoices.find((i) => i.id === p.invoice_id)?.total !== p.amount), 'error', 'Money is off. Tell the developer.');
  check(
    'over-slots',
    'Briefs with more creators agreed than they ask for',
    briefs.filter((b) => b.creators_needed && accepted.filter((t) => t.brief_id === b.id).length > b.creators_needed),
    'warning',
    'Older briefs. Raise the number of creators on the brief.'
  );
  check(
    'settlement-due',
    'Dropped creators still owed money',
    agreements.filter((a) => a.dropped_at && (a.settlement_amount ?? 0) > 0 && !a.settlement_paid_on),
    'warning',
    'Open the campaign, Payments, and record it. The campaign can’t close until then.'
  );
  const dueOf = new Map(campaigns.filter((c) => c.status === 'live' || c.status === 'paused').map((c) => [c.id, c.due_on]));
  check(
    'brief-after-campaign',
    'Briefs due after their campaign',
    briefs.filter((b) => b.deadline && dueOf.get(b.campaign_id) && b.deadline > dueOf.get(b.campaign_id)),
    'error',
    'Move the brief earlier or the campaign later. New ones are refused.'
  );
  check(
    'agreed-after-invoice',
    'Work agreed after the creator invoiced that campaign',
    accepted.filter((t) => invoices.some((i) => i.campaign_id === briefCampaign.get(t.brief_id) && i.creator_id === t.creator_id && ['sent', 'approved', 'paid'].includes(i.status) && t.accepted_at && i.sent_at && t.accepted_at > i.sent_at)),
    'error',
    'One invoice per campaign, so this work has never been billed. Send the invoice back if it is unpaid, or pay the difference outside the platform.'
  );
  check(
    'open-past-deadline',
    'Briefs open to apply past their deadline',
    briefs.filter((b) => b.open_for_applications && b.deadline && b.deadline < today),
    'warning',
    'Creators no longer see them. Change the deadline or close applications.'
  );
  check(
    'live-past-due',
    'Live campaigns past their due date',
    campaigns.filter((c) => c.status === 'live' && c.due_on && c.due_on < today),
    'warning',
    'Chase the videos, move the date, or pause it.'
  );
  check(
    'review-pending-live',
    'Live campaigns with a brief still waiting for your yes',
    campaigns.filter((c) => c.status === 'live' && briefs.some((b) => b.campaign_id === c.id && ['pending', 'declined'].includes(b.review_status))),
    'warning',
    'Open the brief and accept or decline it.'
  );

  // ---- Telling people: what the screens promise must have happened ----------
  const openDeals = deals.filter((t) => ['offered', 'countered'].includes(t.offer_state) && (!t.offer_expires_at || new Date(t.offer_expires_at) > new Date()));
  check(
    'offer-not-emailed',
    'Open offers whose email never went out',
    openDeals.filter((t) => !offerMail.some((m) => m.creator_id === t.creator_id && m.brief_id === t.brief_id && m.delivered === true)),
    'error',
    'The creator sees the offer in their portal but was not emailed. Open the campaign, Briefs, and resend it (withdraw and offer again), or tell them yourself.'
  );
  check(
    'shortlisted-no-offer',
    'Creators on a brief with no offer (never told)',
    links.filter((l) => l.decision === 'pending' && !['offered', 'countered', 'accepted'].includes(dealOf.get(key(l.brief_id, l.creator_id))?.offer_state)),
    'warning',
    'Open the campaign, Briefs, and Send offer, or Remove them.'
  );
  const priced = new Set(pricing.map((p) => p.brief_id));
  check(
    'open-no-fee',
    'Briefs open to apply with no fee set',
    briefs.filter((b) => b.open_for_applications && !priced.has(b.id)),
    'error',
    'Creators see no budget. Open the campaign and use Change budget.'
  );
  const liveCampaigns = new Set(campaigns.filter((c) => c.status === 'live').map((c) => c.id));
  check(
    'open-on-closed-campaign',
    'Briefs open to apply on a campaign that is not live',
    briefs.filter((b) => b.open_for_applications && !liveCampaigns.has(b.campaign_id)),
    'warning',
    'Creators can still apply. Open the campaign and close applications.'
  );

  const dup = (rows: Row[], field: string) => {
    const seen = new Map<string, number>();
    rows.forEach((r) => norm(r[field]) && seen.set(norm(r[field]), (seen.get(norm(r[field])) ?? 0) + 1));
    return rows.filter((r) => (seen.get(norm(r[field])) ?? 0) > 1);
  };
  check('dup-creator-email', 'Creators sharing an email', dup(creators, 'email'), 'error', 'One email, one account. Merge or change one.');
  const staffEmails = new Set(staff.map((s) => norm(s.email)));
  check(
    'two-roles',
    'Emails used by two roles (a creator or brand that is also on the team)',
    [...creators.filter((c) => staffEmails.has(norm(c.email))), ...brands.filter((b) => staffEmails.has(norm(b.contact_email)))],
    'warning',
    'One email can only have one role. Change one of them.'
  );
  check(
    'no-login',
    'Approved creators with no login (BCN can’t offer them work)',
    creators.filter((c) => c.status === 'approved' && !c.auth_user_id),
    'warning',
    'Invite them from Creators (they need an email first). Offers are only sent to creators with a login.'
  );
  return out;
}
