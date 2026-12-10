import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { rankInbox, type InboxItem, type RankedInboxItem } from '@/lib/inbox';
import { addCreatorsPath, ROUTES } from '@/lib/routes';
import { getUnreadCreatorMessages } from '@/lib/data/creatorMessages';
import { groupDeliverables, owesVideo, slotOf, pieceLabel, videoSlots } from '@/lib/journeyStage';
import { dealWork } from '@/lib/pieces';
import { dueDate, type StepKey } from '@/lib/domain/schedule';
import type { Deliverable } from '@/lib/types';

/**
 * Everything waiting on BCN, across every brand and brief, ranked by
 * lib/inbox.ts (overdue first, then oldest). One place answers "what needs
 * me today": brand requests and replies, applicants, briefs live without a
 * price, each creator's next step that's BCN's to take, chases for things
 * stuck with a creator past their time, brand change requests, and
 * payments due.
 */
export async function getInboxItems(): Promise<RankedInboxItem[]> {
  const [briefItems, extraItems] = await Promise.all([getBriefItems(), getNewcomerAndMoneyItems()]);
  return rankInbox([...briefItems, ...extraItems, ...(await getOwedItems())]);
}

async function getBriefItems(): Promise<InboxItem[]> {
  const admin = createAdminClient();

  const { data: briefs, error } = await admin
    .from('briefs')
    .select('*')
    .neq('review_status', 'draft');
  if (error) throw error;
  const briefIds = briefs.map((b) => b.id);
  if (briefIds.length === 0) return [];

  const [links, deliverables, applications, approvals, messages, payByBrief, dueDates, deals] = await Promise.all([
    admin
      .from('brief_creators')
      .select(
        'brief_id, creator_id, created_at, decided_at, mou_sent_at, signed_mou_uploaded_at, mou_received_at, finalized_at, shipping_status, completed_at, payment_completed_at'
      )
      .eq('decision', 'accepted'),
    admin.from('deliverables').select('*'),
    admin.from('brief_applications').select('brief_id, applied_at').eq('status', 'pending'),
    admin
      .from('brief_approvals')
      .select('brief_id, creator_id, stage_label, status, brand_note, responded_at, created_at')
      .order('created_at', { ascending: false }),
    admin.from('brief_messages').select('brief_id, author, body, created_at').order('created_at', { ascending: false }),
    getCreatorPayByBrief(admin, briefIds),
    getVideoDueDates(admin, briefIds),
    admin.from('brief_creator_tracking').select('*').eq('offer_state', 'accepted'),
  ]);
  const dealOf = new Map((deals.data ?? []).map((d) => [`${d.brief_id}:${d.creator_id}`, d]));
  // Step dates and campaign state: nothing is late while a campaign is on hold, and a closed one asks nothing of anyone.
  const [{ data: campaignRows }, { data: planRows }] = await Promise.all([
    admin.from('campaigns').select('id, status'),
    admin.from('brief_plan').select('brief_id, final_delivery_on'),
  ]);
  const campaignStatus = new Map((campaignRows ?? []).map((c) => [c.id, c.status]));
  const finalOn = new Map((planRows ?? []).map((p) => [p.brief_id, p.final_delivery_on]));
  for (const r of [links, deliverables, applications, approvals]) if (r.error) throw r.error;
  if (messages.error && !isMissingSchema(messages.error)) throw messages.error;

  const creatorIds = Array.from(
    new Set([...(links.data ?? []).map((l) => l.creator_id), ...(approvals.data ?? []).map((a) => a.creator_id)])
  );
  const { data: creators } = creatorIds.length
    ? await admin.from('creators').select('id, full_name').in('id', creatorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((creators ?? []).map((c) => [c.id, c.full_name]));

  const { data: brands } = await admin.from('brands').select('id, name');
  const brandName = new Map((brands ?? []).map((b) => [b.id, b.name]));
  const briefById = new Map(briefs.map((b) => [b.id, { ...b, brandName: brandName.get(b.brand_id) ?? '' }]));
  const items: InboxItem[] = [];
  const base = (briefId: string, tab: 'brief' | 'actions' | 'add' | 'messages') => {
    const b = briefById.get(briefId)!;
    return {
      briefId,
      brandId: b.brand_id,
      brandName: b.brandName,
      briefTitle: b.title,
      // The brief's own tab for requests and messages; the Creators tab
      // (with its add tools open, for applicants) for everything else.
      href: `${ROUTES.admin.brands}/${b.brand_id}/briefs/${briefId}?tab=${tab === 'actions' ? 'creators' : tab}`,
    };
  };

  // Brand side: new requests, unanswered replies.
  for (const b of briefById.values()) {
    if (b.origin === 'brand' && b.review_status === 'pending') {
      items.push({ key: `request:${b.id}`, kind: 'request', title: `Review ${b.brandName}'s request`, detail: null, since: b.created_at, ...base(b.id, 'brief') });
    }
    if (b.open_for_applications && b.review_status === 'approved' && !payByBrief.has(b.id)) {
      items.push({
        key: `no_pay:${b.id}`,
        kind: 'no_pay',
        title: 'Set the creator pay',
        detail: 'Published to Find work without a price.',
        since: b.created_at,
        ...base(b.id, 'brief'),
      });
    }
  }
  const latestMessage = new Map<string, { author: string; body: string; created_at: string }>();
  for (const m of messages.data ?? []) if (!latestMessage.has(m.brief_id)) latestMessage.set(m.brief_id, m);
  for (const [briefId, m] of latestMessage) {
    if (m.author !== 'brand' || !briefById.has(briefId)) continue;
    const b = briefById.get(briefId)!;
    items.push({
      key: `brand_message:${briefId}`,
      kind: 'brand_message',
      title: `Reply to ${b.brandName}`,
      detail: `“${m.body.length > 140 ? `${m.body.slice(0, 140)}…` : m.body}”`,
      since: m.created_at,
      ...base(briefId, 'messages'),
    });
  }

  // Applicants waiting, one row per brief.
  const waiting = new Map<string, { count: number; oldest: string }>();
  for (const a of applications.data ?? []) {
    const w = waiting.get(a.brief_id);
    if (!w) waiting.set(a.brief_id, { count: 1, oldest: a.applied_at });
    else waiting.set(a.brief_id, { count: w.count + 1, oldest: a.applied_at < w.oldest ? a.applied_at : w.oldest });
  }
  for (const [briefId, w] of waiting) {
    if (!briefById.has(briefId) || briefById.get(briefId)!.review_status === 'declined') continue;
    items.push({
      key: `applicants:${briefId}`,
      kind: 'applicants',
      title: `${w.count} applicant${w.count === 1 ? '' : 's'} waiting`,
      detail: 'Applied through Find work.',
      since: w.oldest,
      ...base(briefId, 'add'),
    });
  }

  // Each creator's next step, when it's BCN's to take or overdue with them.
  const deliverableRows = new Map<string, Deliverable[]>();
  for (const d of deliverables.data ?? []) {
    const k = `${d.brief_id}:${d.creator_id}`;
    deliverableRows.set(k, [...(deliverableRows.get(k) ?? []), d]);
  }
  const today = new Date().toISOString().slice(0, 10);

  for (const l of links.data ?? []) {
    const b = briefById.get(l.brief_id);
    if (!b || (b.origin === 'brand' && b.review_status !== 'approved')) continue;
    const name = nameOf.get(l.creator_id) ?? 'A creator';
    const key = `${l.brief_id}:${l.creator_id}`;
    // The row's button lands on that creator's panel, not just the brief.
    const at = { creatorId: l.creator_id, ...base(l.brief_id, 'actions'), href: `${base(l.brief_id, 'actions').href}&creator=${l.creator_id}` };
    const state = campaignStatus.get(b.campaign_id) ?? 'live';
    if (state === 'completed' || state === 'cancelled') continue;
    const paused = state === 'paused';
    const final = finalOn.get(l.brief_id) ?? null;
    /** Due on the step's own date when the brief has one; never while paused. */
    const by = (step: StepKey) => (paused ? { dueAt: '2999-01-01T00:00:00Z' } : final ? { dueAt: `${dueDate(step, final)}T00:00:00+05:30` } : {});
    const owed = groupDeliverables(deliverableRows.get(key) ?? [], dealWork(dealOf.get(key), b));
    const script = owed.scripts.some((x) => x.status === 'approved');
    const sentBack = owed.scripts.find((x) => x.status === 'rejected');
    const many = videoSlots(owed) > 1;
    const due = dueDates.get(key);

    // Paying happens from their invoice (below), so a finished creator asks nothing more here.
    if (l.payment_completed_at || l.completed_at) continue;
    if (!l.mou_sent_at && !l.mou_received_at) {
      items.push({ key: `send_agreement:${key}`, kind: 'send_agreement', title: `Send ${name} their agreement`, detail: null, since: l.decided_at ?? l.created_at, ...at, ...by('agreement') });
    } else if (l.signed_mou_uploaded_at && !l.mou_received_at) {
      items.push({ key: `check_signed:${key}`, kind: 'check_signed', title: `Check ${name}'s signed agreement`, detail: null, since: l.signed_mou_uploaded_at, ...at });
    } else if (l.mou_sent_at && !l.mou_received_at) {
      const chaseFrom = new Date(new Date(l.mou_sent_at).getTime() + 5 * 86_400_000);
      if (!paused && chaseFrom.getTime() < Date.now()) {
        items.push({ key: `chase_agreement:${key}`, kind: 'chase_agreement', title: `Chase ${name}: agreement not signed`, detail: null, since: l.mou_sent_at, ...at });
      }
    }
    // Only when there is a product to ship.
    if (b.product_needed && l.finalized_at && l.shipping_status === 'not_shipped') {
      items.push({ key: `ship:${key}`, kind: 'ship', title: `Ship ${name}'s product`, detail: null, since: l.finalized_at, ...at, ...by('product') });
    }
    if (l.mou_received_at && owed.scripts.length === 0) {
      items.push({ key: `script:${key}`, kind: 'script', title: `Share ${name}'s script`, detail: null, since: l.mou_received_at, ...at, ...by('script') });
    }
    if (sentBack) {
      items.push({ key: `script_back:${key}`, kind: 'brand_changes', title: `${b.brandName} wants ${name}'s script changed`, detail: sentBack.feedback ? `“${sentBack.feedback}”` : null, since: sentBack.brand_decided_at ?? sentBack.submitted_at, ...at });
    }
    // Each video waiting on BCN is its own item ("Video 2" when they owe several).
    const toReview = owed.videos.filter((v) => v.status === 'pending_admin');
    for (const v of toReview) {
      items.push({
        key: `video:${key}:${slotOf(v)}`,
        kind: 'video_review',
        title: `Review ${name}'s ${many ? pieceLabel(owed, slotOf(v)) : pieceLabel(owed, slotOf(v)).toLowerCase()}`,
        detail: null,
        since: v.submitted_at,
        ...at,
      });
    }
    if (!paused && toReview.length === 0 && script && owesVideo(owed) && due && due <= today) {
      items.push({
        key: `chase_video:${key}`,
        kind: 'chase_video',
        title: `Chase ${name}: work overdue`,
        detail: `Was due ${due}.`,
        since: due,
        dueAt: `${due}T23:59:59Z`,
        ...at,
      });
    }
  }

  // The brand asked for changes, on the latest request for that stage.
  const seen = new Set<string>();
  for (const a of approvals.data ?? []) {
    const key = `${a.brief_id}:${a.creator_id}:${a.stage_label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (a.status !== 'changes_requested' || !briefById.has(a.brief_id)) continue;
    const b = briefById.get(a.brief_id)!;
    items.push({
      key: `brand_changes:${key}`,
      kind: 'brand_changes',
      title:
        a.stage_label === 'Creator'
          ? `${b.brandName} declined ${nameOf.get(a.creator_id) ?? 'a creator'} for ${b.title}`
          : `${b.brandName} asked for changes on ${nameOf.get(a.creator_id) ?? 'a creator'}'s ${a.stage_label.toLowerCase()}`,
      detail: a.brand_note ? `“${a.brand_note}”` : null,
      since: a.responded_at ?? a.created_at,
      creatorId: a.creator_id,
      ...base(a.brief_id, 'actions'),
      // A declined creator: pick someone else. Anything else: that creator's panel.
      href: a.stage_label === 'Creator' && b.campaign_id ? addCreatorsPath(b.campaign_id, a.brief_id) : `${base(a.brief_id, 'actions').href}&creator=${a.creator_id}`,
    });
  }

  // The brand approved a creator BCN sent it: the offer is next (unless one is already out).
  const approvedCreators = [...seen].length ? (approvals.data ?? []).filter((x) => x.stage_label === 'Creator') : [];
  if (approvedCreators.length) {
    const { data: tracked } = await admin
      .from('brief_creator_tracking')
      .select('brief_id, creator_id, offer_state')
      .in('brief_id', [...new Set(approvedCreators.map((x) => x.brief_id))]);
    const live = new Set((tracked ?? []).filter((t) => ['offered', 'countered', 'accepted'].includes(t.offer_state)).map((t) => `${t.brief_id}:${t.creator_id}`));
    const latestStage = new Map<string, (typeof approvedCreators)[number]>();
    for (const x of approvedCreators) if (!latestStage.has(`${x.brief_id}:${x.creator_id}`)) latestStage.set(`${x.brief_id}:${x.creator_id}`, x);
    for (const [k, x] of latestStage) {
      if (x.status !== 'approved' || live.has(k) || !briefById.has(x.brief_id)) continue;
      const b = briefById.get(x.brief_id)!;
      items.push({
        key: `send_offer:${k}`,
        kind: 'send_offer',
        title: `${b.brandName} approved ${nameOf.get(x.creator_id) ?? 'a creator'}: send the offer`,
        detail: b.title,
        since: x.responded_at ?? x.created_at,
        creatorId: x.creator_id,
        ...base(x.brief_id, 'brief'),
        // Lands on the offer form with that creator already picked.
        href: b.campaign_id ? `${addCreatorsPath(b.campaign_id, x.brief_id)}?creator=${x.creator_id}` : base(x.brief_id, 'brief').href,
      });
    }
  }

  // A brand's comment on a video, until BCN replies, approves it or sends it back.
  const commentRows = await admin.from('video_comments').select('*').order('created_at', { ascending: false });
  if (!commentRows.error) {
    const lastByVideo = new Map<string, { brief_id: string; author: string; body: string; created_at: string; dismissed_at?: string | null }>();
    for (const c of commentRows.data ?? []) if (!lastByVideo.has(c.deliverable_id)) lastByVideo.set(c.deliverable_id, c);
    for (const [deliverableId, c] of lastByVideo) {
      const d = (deliverables.data ?? []).find((x) => x.id === deliverableId);
      // A comment after approval waits until BCN ignores it, replies or opens a paid revision.
      if (c.author !== 'brand' || !d || c.dismissed_at || d.status === 'rejected' || !briefById.has(c.brief_id)) continue;
      // Written before BCN approved it: BCN had it in front of them then.
      if (d.status === 'approved' && d.admin_decided_at && c.created_at < d.admin_decided_at) continue;
      const b = briefById.get(c.brief_id)!;
      items.push({
        key: `brand_comment:${deliverableId}`,
        kind: 'brand_comment',
        title: `${b.brandName} commented on ${nameOf.get(d.creator_id) ?? 'a creator'}'s ${d.status === 'approved' ? 'approved video' : 'video'}`,
        detail: `“${c.body.length > 140 ? `${c.body.slice(0, 140)}…` : c.body}”`,
        since: c.created_at,
        creatorId: d.creator_id,
        ...base(c.brief_id, 'actions'),
        href: `${base(c.brief_id, 'actions').href}&creator=${d.creator_id}`,
      });
    }
  }

  // Creators who wrote to BCN (migration 0053), one row per conversation.
  const unread = await getUnreadCreatorMessages();
  const seenThread = new Set<string>();
  const unreadNames = unread.length
    ? new Map(
        ((await admin.from('creators').select('id, full_name').in('id', [...new Set(unread.map((m) => m.creatorId))])).data ?? []).map((c) => [
          c.id,
          c.full_name,
        ])
      )
    : new Map<string, string>();
  for (const m of unread) {
    const key = `${m.briefId}:${m.creatorId}`;
    if (seenThread.has(key) || !briefById.has(m.briefId)) continue;
    seenThread.add(key);
    items.push({
      key: `creator_message:${key}`,
      kind: 'creator_message',
      title: `Reply to ${unreadNames.get(m.creatorId) ?? 'a creator'}`,
      detail: `“${m.body.length > 140 ? `${m.body.slice(0, 140)}…` : m.body}”`,
      since: m.at,
      ...base(m.briefId, 'messages'),
    });
  }

  return items;
}

/**
 * What arrives from outside a brief: creator applications, website leads,
 * brands that signed up and wait to be switched on, creators who asked for
 * a different fee, and invoices to check (migration 0057). None of these was
 * in the old Inbox, which is why a test application and lead never showed.
 */
async function getNewcomerAndMoneyItems(): Promise<InboxItem[]> {
  const admin = createAdminClient();
  const items: InboxItem[] = [];
  const [applicants, leads, signups, deals, invoices] = await Promise.all([
    admin.from('creators').select('id, full_name, city, created_at').in('status', ['applied', 'in_review']).order('created_at'),
    admin.from('leads').select('*').eq('status', 'new').order('created_at'),
    admin.from('brands').select('id, name, contact_email, created_at').eq('status', 'inactive').is('password_set_at', null).not('auth_user_id', 'is', null),
    admin.from('brief_creator_tracking').select('brief_id, creator_id, offer_expires_at, updated_at').eq('offer_state', 'countered'),
    admin.from('invoices').select('id, campaign_id, creator_id, number, total, sent_at').in('status', ['sent', 'approved']),
  ]);
  const none = { briefTitle: '', briefId: '', brandId: '' };

  for (const c of applicants.data ?? []) {
    items.push({ key: `application:${c.id}`, kind: 'application', title: `${c.full_name} applied as a creator`, detail: c.city, brandName: 'Creator application', ...none, creatorId: c.id, href: `${ROUTES.admin.creators}/${c.id}`, since: c.created_at });
  }
  for (const l of leads.data ?? []) {
    // A brand that already has an account asking for more work is a request, not a stranger writing in.
    const asked = Boolean(l.converted_brand_id);
    items.push({
      key: `lead:${l.id}`,
      kind: asked ? 'request' : 'lead',
      title: asked ? `${l.brand_name} asked for a campaign` : `${l.brand_name} wrote in`,
      detail: [asked ? null : l.name, l.budget, l.message?.slice(0, 120)].filter(Boolean).join(' · '),
      brandName: asked ? 'Campaign request' : 'Website lead',
      ...none,
      href: ROUTES.admin.leads,
      since: l.created_at,
    });
  }
  for (const b of signups.data ?? []) {
    items.push({ key: `brand_signup:${b.id}`, kind: 'brand_signup', title: `${b.name} signed up and needs switching on`, detail: b.contact_email, brandName: 'Brand sign-up', ...none, brandId: b.id, href: `${ROUTES.admin.brands}/${b.id}`, since: b.created_at });
  }

  // Before migration 0057 these two tables don't exist: skip them quietly.
  const dealRows = deals.error ? [] : (deals.data ?? []);
  const invoiceRows = invoices.error ? [] : (invoices.data ?? []);
  const briefIds = [...new Set(dealRows.map((d) => d.brief_id))];
  const campaignIds = [...new Set(invoiceRows.map((i) => i.campaign_id))];
  const creatorIds = [...new Set([...dealRows.map((d) => d.creator_id), ...invoiceRows.map((i) => i.creator_id)])];
  const [{ data: briefs }, { data: campaigns }, { data: creators }] = await Promise.all([
    briefIds.length ? admin.from('briefs').select('id, title, brand_id, campaign_id').in('id', briefIds) : Promise.resolve({ data: [] as { id: string; title: string; brand_id: string; campaign_id: string }[] }),
    campaignIds.length ? admin.from('campaigns').select('id, name, brand_id').in('id', campaignIds) : Promise.resolve({ data: [] as { id: string; name: string; brand_id: string }[] }),
    creatorIds.length ? admin.from('creators').select('id, full_name').in('id', creatorIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  const brandIds = [...new Set([...(briefs ?? []).map((b) => b.brand_id), ...(campaigns ?? []).map((c) => c.brand_id)])];
  const { data: brands } = brandIds.length ? await admin.from('brands').select('id, name').in('id', brandIds) : { data: [] as { id: string; name: string }[] };
  const brandName = new Map((brands ?? []).map((b) => [b.id, b.name]));
  const name = new Map((creators ?? []).map((c) => [c.id, c.full_name]));

  for (const d of dealRows) {
    const b = (briefs ?? []).find((x) => x.id === d.brief_id);
    if (!b) continue;
    items.push({
      key: `counter_offer:${d.brief_id}:${d.creator_id}`,
      kind: 'counter_offer',
      title: `${name.get(d.creator_id) ?? 'A creator'} asked for a different fee`,
      detail: 'Accept, counter, keep your offer as final, or withdraw.',
      brandName: brandName.get(b.brand_id) ?? '',
      briefTitle: b.title,
      briefId: b.id,
      brandId: b.brand_id,
      creatorId: d.creator_id,
      href: `${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}?tab=creators`,
      since: d.updated_at,
      dueAt: d.offer_expires_at ?? undefined,
    });
  }
  for (const i of invoiceRows) {
    const c = (campaigns ?? []).find((x) => x.id === i.campaign_id);
    items.push({
      key: `invoice:${i.id}`,
      kind: 'invoice',
      title: `${name.get(i.creator_id) ?? 'A creator'} sent invoice ${i.number}, ₹${i.total.toLocaleString('en-IN')}`,
      detail: 'Check it and pay, or send it back.',
      brandName: brandName.get(c?.brand_id ?? '') ?? '',
      briefTitle: c?.name ?? '',
      briefId: i.campaign_id,
      campaignId: i.campaign_id,
      brandId: c?.brand_id ?? '',
      creatorId: i.creator_id,
      href: ROUTES.admin.payments,
      since: i.sent_at,
    });
  }
  return items;
}

/**
 * Money and goods still owed outside invoices: what a dropped creator is due,
 * ad rights extensions the creator agreed to, and products to come back.
 */
async function getOwedItems(): Promise<InboxItem[]> {
  const admin = createAdminClient();
  const [settlements, returns, extensions] = await Promise.all([
    admin.from('campaign_creators').select('campaign_id, creator_id, settlement_amount, dropped_at').not('dropped_at', 'is', null).is('settlement_paid_on', null).gt('settlement_amount', 0),
    admin.from('campaign_creators').select('campaign_id, creator_id, dropped_at').eq('product_to_return', true).is('product_returned_at', null),
    admin.from('ad_rights_extensions').select('id, brief_id, creator_id, fee, answered_at').eq('state', 'accepted').is('paid_on', null),
  ]);
  const owed = settlements.error ? [] : (settlements.data ?? []);
  const back = returns.error ? [] : (returns.data ?? []);
  const rights = extensions.error ? [] : (extensions.data ?? []);
  if (!owed.length && !back.length && !rights.length) return [];

  const [{ data: briefs }, { data: campaigns }] = await Promise.all([
    admin.from('briefs').select('id, title, brand_id, campaign_id'),
    admin.from('campaigns').select('id, name, brand_id'),
  ]);
  const creatorIds = [...new Set([...owed, ...back, ...rights].map((r) => r.creator_id))];
  const [{ data: creators }, { data: brands }] = await Promise.all([admin.from('creators').select('id, full_name').in('id', creatorIds), admin.from('brands').select('id, name')]);
  const name = (id: string) => creators?.find((c) => c.id === id)?.full_name ?? 'A creator';
  const brandOf = (id: string | undefined) => brands?.find((b) => b.id === id)?.name ?? '';
  // A campaign's items carry its first brief, so they reach the campaign's owner.
  const onCampaign = (campaignId: string) => {
    const c = campaigns?.find((x) => x.id === campaignId);
    return { brandName: brandOf(c?.brand_id), briefTitle: c?.name ?? '', briefId: briefs?.find((b) => b.campaign_id === campaignId)?.id ?? campaignId, brandId: c?.brand_id ?? '', campaignId };
  };
  const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  return [
    ...owed.map((r) => ({
      key: `settlement:${r.campaign_id}:${r.creator_id}`,
      kind: 'pay' as const,
      title: `Pay ${name(r.creator_id)}'s settlement, ${inr(r.settlement_amount ?? 0)}`,
      detail: 'Dropped from the campaign.',
      since: r.dropped_at!,
      creatorId: r.creator_id,
      href: `${ROUTES.admin.campaigns}/${r.campaign_id}?tab=payments`,
      ...onCampaign(r.campaign_id),
    })),
    ...back.map((r) => ({
      key: `product_back:${r.campaign_id}:${r.creator_id}`,
      kind: 'product_back' as const,
      title: `${name(r.creator_id)} has a product to send back`,
      detail: null,
      since: r.dropped_at ?? new Date().toISOString(),
      creatorId: r.creator_id,
      href: `${ROUTES.admin.campaigns}/${r.campaign_id}`,
      ...onCampaign(r.campaign_id),
    })),
    ...rights.map((r) => {
      const b = briefs?.find((x) => x.id === r.brief_id);
      return {
        key: `extension:${r.id}`,
        kind: 'pay' as const,
        title: `Pay ${name(r.creator_id)} ${inr(r.fee)} for the ad rights extension`,
        detail: null,
        since: r.answered_at ?? new Date().toISOString(),
        creatorId: r.creator_id,
        href: `${ROUTES.admin.brands}/${b?.brand_id}/briefs/${r.brief_id}?tab=creators&creator=${r.creator_id}`,
        brandName: brandOf(b?.brand_id),
        briefTitle: b?.title ?? '',
        briefId: r.brief_id,
        brandId: b?.brand_id ?? '',
        campaignId: b?.campaign_id,
      };
    }),
  ];
}
