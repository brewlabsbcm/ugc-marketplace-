import 'server-only';
import { videoStillCounts } from '@/lib/domain/journey';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { CURRENT_AGREEMENT_VERSION } from '@/lib/agreement';
import { ROUTES } from '@/lib/routes';
import type { HealthStatus } from '@/lib/data/health';

/**
 * Every hand-off between creators, brands and BCN, as a live count: how
 * many are waiting at each step and how long the oldest has waited. A step
 * turns amber when anything has waited past its limit, red when it has
 * waited three times as long. This is where "a creator uploaded and nobody
 * looked" or "a brand asked and nobody answered" shows up.
 */

export type Party = 'Creator' | 'Brand' | 'BCN';

export interface JourneyStep {
  key: string;
  /** Who is waiting, and on whom. */
  from: Party;
  to: Party;
  label: string;
  /** What the waiting party needs. */
  detail: string;
  count: number;
  oldestAt: string | null;
  limitDays: number;
  status: HealthStatus;
  href: string;
  /** Set when the step can't be counted (a migration not applied). */
  unavailable?: string;
}

const DAY = 86_400_000;

function judge(count: number, oldestAt: string | null, limitDays: number): HealthStatus {
  if (count === 0 || !oldestAt) return 'ok';
  const age = (Date.now() - new Date(oldestAt).getTime()) / DAY;
  if (age > limitDays * 3) return 'error';
  if (age > limitDays) return 'warning';
  return 'ok';
}

function oldest(dates: (string | null | undefined)[]): string | null {
  const valid = dates.filter((d): d is string => Boolean(d)).sort();
  return valid[0] ?? null;
}

export async function getJourneySteps(): Promise<JourneyStep[]> {
  const admin = createAdminClient();
  const steps: JourneyStep[] = [];
  const add = (s: Omit<JourneyStep, 'status'>) => steps.push({ ...s, status: s.unavailable ? 'warning' : judge(s.count, s.oldestAt, s.limitDays) });

  const [applicants, approvedNoPassword, acceptances, approvedCreators, brands, briefs, approvals, deliverables, messages, links] = await Promise.all([
    admin.from('creators').select('created_at').in('status', ['applied', 'in_review']),
    admin.from('creators').select('reviewed_at, email').eq('status', 'approved').is('password_set_at', null),
    admin.from('creator_agreement_acceptances').select('creator_id').eq('agreement_version', CURRENT_AGREEMENT_VERSION),
    admin.from('creators').select('id, password_set_at').eq('status', 'approved').not('password_set_at', 'is', null),
    admin.from('brands').select('status, password_set_at, created_at'),
    admin.from('briefs').select('id, created_at, review_status, origin, campaign_id'),
    admin.from('brief_approvals').select('created_at').eq('status', 'pending'),
    admin.from('deliverables').select('type, status, submitted_at, admin_decided_at, brief_id, creator_id'),
    admin.from('brief_messages').select('brief_id, author, created_at').order('created_at', { ascending: false }).limit(2000),
    admin
      .from('brief_creators')
      .select('decision, signed_mou_uploaded_at, mou_received_at, finalized_at, shipping_status, completed_at, payment_completed_at, decided_at')
      .eq('decision', 'accepted'),
  ]);

  // ---- Creator -> BCN ----------------------------------------------------
  add({
    key: 'applications',
    from: 'Creator',
    to: 'BCN',
    label: 'Applications to review',
    detail: 'New applicants waiting for approve or reject.',
    count: applicants.data?.length ?? 0,
    oldestAt: oldest(applicants.data?.map((r) => r.created_at) ?? []),
    limitDays: 3,
    href: ROUTES.admin.creators,
  });

  const { data: droppedRows } = await admin.from('campaign_creators').select('campaign_id, creator_id').not('dropped_at', 'is', null);
  const dropped = new Set((droppedRows ?? []).map((d) => `${d.campaign_id}:${d.creator_id}`));
  const campaignOf = new Map((briefs.data ?? []).map((b) => [b.id, b.campaign_id]));
  const signedOff = (deliverables.data ?? []).filter((d) => d.status === 'pending_admin' && videoStillCounts(d.status, dropped.has(`${campaignOf.get(d.brief_id)}:${d.creator_id}`)));
  add({
    key: 'videos-bcn',
    from: 'Creator',
    to: 'BCN',
    label: 'Videos to check',
    detail: 'Creators submitted a video; BCN hasn’t approved it or sent it back.',
    count: signedOff.length,
    oldestAt: oldest(signedOff.map((d) => d.submitted_at)),
    limitDays: 2,
    href: ROUTES.admin.inbox,
  });

  const agreementsToCheck = (links.data ?? []).filter((l) => l.signed_mou_uploaded_at && !l.mou_received_at);
  add({
    key: 'signed-agreements',
    from: 'Creator',
    to: 'BCN',
    label: 'Signed agreements to accept',
    detail: 'Creators sent their signed campaign agreement.',
    count: agreementsToCheck.length,
    oldestAt: oldest(agreementsToCheck.map((l) => l.signed_mou_uploaded_at)),
    limitDays: 2,
    href: ROUTES.admin.inbox,
  });

  const creatorMessages = await admin.from('creator_messages').select('created_at').eq('author', 'creator').is('read_at', null);
  add({
    key: 'creator-messages',
    from: 'Creator',
    to: 'BCN',
    label: 'Creator messages unread',
    detail: 'Creators wrote to BCN about a campaign.',
    count: creatorMessages.data?.length ?? 0,
    oldestAt: oldest(creatorMessages.data?.map((m) => m.created_at) ?? []),
    limitDays: 1,
    href: ROUTES.admin.inbox,
    unavailable: isMissingSchema(creatorMessages.error) ? 'Needs migration 0053' : undefined,
  });

  // ---- Brand -> BCN ------------------------------------------------------
  const briefRequests = (briefs.data ?? []).filter((b) => b.review_status === 'pending');
  add({
    key: 'brief-requests',
    from: 'Brand',
    to: 'BCN',
    label: 'Brief requests to review',
    detail: 'Briefs brands sent that BCN hasn’t accepted or sent back.',
    count: briefRequests.length,
    oldestAt: oldest(briefRequests.map((b) => b.created_at)),
    limitDays: 2,
    href: ROUTES.admin.briefRequests,
  });

  // A thread whose last word is the brand's is waiting on BCN.
  const lastByBrief = new Map<string, { author: string; created_at: string }>();
  for (const m of messages.data ?? []) if (!lastByBrief.has(m.brief_id)) lastByBrief.set(m.brief_id, m);
  const unanswered = [...lastByBrief.values()].filter((m) => m.author === 'brand');
  add({
    key: 'brand-messages',
    from: 'Brand',
    to: 'BCN',
    label: 'Brand messages unanswered',
    detail: 'Threads where the brand wrote last.',
    count: unanswered.length,
    oldestAt: oldest(unanswered.map((m) => m.created_at)),
    limitDays: 1,
    href: ROUTES.admin.inbox,
    unavailable: isMissingSchema(messages.error) ? 'Needs migration 0042' : undefined,
  });

  // ---- BCN -> Brand ------------------------------------------------------
  add({
    key: 'brand-approvals',
    from: 'BCN',
    to: 'Brand',
    label: 'Creators waiting for the brand’s yes',
    detail: 'Creators BCN sent to the brand to approve.',
    count: approvals.data?.length ?? 0,
    oldestAt: oldest(approvals.data?.map((a) => a.created_at) ?? []),
    limitDays: 3,
    href: ROUTES.admin.briefs,
  });

  // Brands approve scripts, never videos. A video still marked this way is
  // from the old flow, and the data checks say what to do with it.
  const withBrand = (deliverables.data ?? []).filter((d) => d.status === 'pending_brand' && d.type === 'script');
  add({
    key: 'scripts-brand',
    from: 'BCN',
    to: 'Brand',
    label: 'Scripts with the brand',
    detail: 'Waiting for the brand to approve or ask for changes.',
    count: withBrand.length,
    oldestAt: oldest(withBrand.map((d) => d.admin_decided_at ?? d.submitted_at)),
    limitDays: 3,
    href: ROUTES.admin.briefs,
  });

  const activeNoPassword = (brands.data ?? []).filter((b) => b.status === 'active' && !b.password_set_at);
  add({
    key: 'brand-no-password',
    from: 'BCN',
    to: 'Brand',
    label: 'Active brands that never set a password',
    detail: 'Turned on, but the set-up email was never used. Resend it from the brand’s page.',
    count: activeNoPassword.length,
    oldestAt: oldest(activeNoPassword.map((b) => b.created_at)),
    limitDays: 3,
    href: ROUTES.admin.brands,
  });

  // ---- BCN -> Creator ----------------------------------------------------
  const invited = (approvedNoPassword.data ?? []).filter((c) => c.email);
  add({
    key: 'creator-no-password',
    from: 'BCN',
    to: 'Creator',
    label: 'Approved creators who never logged in',
    detail: 'Approved with an email, but the set-up link was never used. Send an invite from their page.',
    count: invited.length,
    oldestAt: oldest(invited.map((c) => c.reviewed_at)),
    limitDays: 5,
    href: `${ROUTES.admin.creators}?tab=all`,
  });

  const noEmail = (approvedNoPassword.data ?? []).filter((c) => !c.email).length;
  steps.push({
    key: 'creator-no-email',
    from: 'BCN',
    to: 'Creator',
    label: 'Approved creators with no email',
    detail: 'On the roster but can’t be invited until someone adds their email.',
    count: noEmail,
    oldestAt: null,
    limitDays: 0,
    status: noEmail > 0 ? 'warning' : 'ok',
    href: `${ROUTES.admin.creators}?tab=all`,
  });

  const accepted = new Set((acceptances.data ?? []).map((a) => a.creator_id));
  const noAgreement = (approvedCreators.data ?? []).filter((c) => !accepted.has(c.id));
  add({
    key: 'creator-agreement',
    from: 'Creator',
    to: 'BCN',
    label: 'Creators who haven’t accepted the agreement',
    detail: 'Logged in once but stopped at the creator agreement.',
    count: noAgreement.length,
    oldestAt: oldest(noAgreement.map((c) => c.password_set_at)),
    limitDays: 5,
    href: `${ROUTES.admin.creators}?tab=all`,
  });

  const toShip = (links.data ?? []).filter((l) => l.finalized_at && l.shipping_status === 'not_shipped' && !l.completed_at);
  add({
    key: 'to-ship',
    from: 'BCN',
    to: 'Creator',
    label: 'Products to ship',
    detail: 'Creators confirmed on a campaign, product not sent yet.',
    count: toShip.length,
    oldestAt: oldest(toShip.map((l) => l.finalized_at)),
    limitDays: 5,
    href: ROUTES.admin.briefs,
  });

  // ---- Offers, applications and invoices (campaigns, migration 0057) ---------
  const [waitingApps, dealRows, sentInvoices, openOnLive] = await Promise.all([
    admin.from('brief_applications').select('applied_at').eq('status', 'pending'),
    admin.from('brief_creator_tracking').select('brief_id, creator_id, offer_state, offer_sent_at, updated_at, offer_expires_at'),
    admin.from('invoices').select('sent_at').eq('status', 'sent'),
    admin.from('brief_creators').select('brief_id, creator_id, decision').eq('decision', 'pending'),
  ]);
  const now = Date.now();
  const deals = dealRows.data ?? [];

  add({
    key: 'brief-applicants',
    from: 'Creator',
    to: 'BCN',
    label: 'Applicants to answer',
    detail: 'Creators applied to an open brief and are waiting for an offer or a no.',
    count: waitingApps.data?.length ?? 0,
    oldestAt: oldest(waitingApps.data?.map((a) => a.applied_at) ?? []),
    limitDays: 3,
    href: ROUTES.admin.campaigns,
  });

  const counters = deals.filter((d) => d.offer_state === 'countered');
  add({
    key: 'counters',
    from: 'Creator',
    to: 'BCN',
    label: 'Fee suggestions to answer',
    detail: 'A creator suggested a different fee on an offer and is waiting.',
    count: counters.length,
    oldestAt: oldest(counters.map((d) => d.updated_at)),
    limitDays: 1,
    href: ROUTES.admin.campaigns,
  });

  const open = deals.filter((d) => d.offer_state === 'offered' && (!d.offer_expires_at || Date.parse(d.offer_expires_at) > now));
  add({
    key: 'offers-out',
    from: 'BCN',
    to: 'Creator',
    label: 'Offers waiting for an answer',
    detail: 'Offers sent to creators who haven’t accepted, suggested a fee or declined yet.',
    count: open.length,
    oldestAt: oldest(open.map((d) => d.offer_sent_at)),
    limitDays: 2,
    href: ROUTES.admin.campaigns,
  });

  const hasDeal = new Set(deals.filter((d) => ['offered', 'countered', 'accepted'].includes(d.offer_state)).map((d) => `${d.brief_id}:${d.creator_id}`));
  const shortlistedOnly = (openOnLive.data ?? []).filter((l) => !hasDeal.has(`${l.brief_id}:${l.creator_id}`));
  add({
    key: 'shortlisted-no-offer',
    from: 'BCN',
    to: 'Creator',
    label: 'Creators on a brief with no offer',
    detail: 'Added to a brief earlier but never sent an offer, so they have not been told anything.',
    count: shortlistedOnly.length,
    oldestAt: null,
    limitDays: 2,
    href: ROUTES.admin.campaigns,
    // No timestamp on these rows: any at all is worth a look.
    ...(shortlistedOnly.length ? { oldestAt: new Date(now - 3 * 2 * DAY).toISOString() } : {}),
  });

  add({
    key: 'invoices-to-check',
    from: 'Creator',
    to: 'BCN',
    label: 'Invoices to check and pay',
    detail: 'A creator sent their invoice for a finished campaign.',
    count: sentInvoices.data?.length ?? 0,
    oldestAt: oldest(sentInvoices.data?.map((i) => i.sent_at) ?? []),
    limitDays: 5,
    href: ROUTES.admin.payments,
  });

  return steps;
}
