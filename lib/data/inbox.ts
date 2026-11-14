import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { rankInbox, type InboxItem, type RankedInboxItem } from '@/lib/inbox';
import { ROUTES } from '@/lib/routes';
import { getUnreadCreatorMessages } from '@/lib/data/creatorMessages';
import { groupDeliverables, owesVideo, slotOf } from '@/lib/journeyStage';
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
  const admin = createAdminClient();

  const { data: briefs, error } = await admin
    .from('briefs')
    .select('id, title, brand_id, origin, review_status, open_for_applications, created_at, videos_needed')
    .neq('review_status', 'draft');
  if (error) throw error;
  const briefIds = briefs.map((b) => b.id);
  if (briefIds.length === 0) return [];

  const [links, deliverables, applications, approvals, messages, payByBrief, dueDates] = await Promise.all([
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
  ]);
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
    const at = { creatorId: l.creator_id, ...base(l.brief_id, 'actions') };
    const owed = groupDeliverables(deliverableRows.get(key) ?? [], b.videos_needed ?? null);
    const script = owed.scripts.length > 0;
    const many = owed.videosExpected > 1;
    const due = dueDates.get(key);

    if (l.payment_completed_at) continue;
    if (l.completed_at) {
      items.push({ key: `pay:${key}`, kind: 'pay', title: `Pay ${name}`, detail: 'Campaign complete.', since: l.completed_at, ...at });
      continue;
    }
    if (!l.mou_sent_at && !l.mou_received_at) {
      items.push({ key: `send_agreement:${key}`, kind: 'send_agreement', title: `Send ${name} their agreement`, detail: null, since: l.decided_at ?? l.created_at, ...at });
    } else if (l.signed_mou_uploaded_at && !l.mou_received_at) {
      items.push({ key: `check_signed:${key}`, kind: 'check_signed', title: `Check ${name}'s signed agreement`, detail: null, since: l.signed_mou_uploaded_at, ...at });
    } else if (l.mou_sent_at && !l.mou_received_at) {
      const chaseFrom = new Date(new Date(l.mou_sent_at).getTime() + 5 * 86_400_000);
      if (chaseFrom.getTime() < Date.now()) {
        items.push({ key: `chase_agreement:${key}`, kind: 'chase_agreement', title: `Chase ${name}: agreement not signed`, detail: null, since: l.mou_sent_at, ...at });
      }
    }
    if (l.finalized_at && l.shipping_status === 'not_shipped') {
      items.push({ key: `ship:${key}`, kind: 'ship', title: `Ship ${name}'s product`, detail: null, since: l.finalized_at, ...at });
    }
    if (l.mou_received_at && !script) {
      items.push({ key: `script:${key}`, kind: 'script', title: `Share ${name}'s script`, detail: null, since: l.mou_received_at, ...at });
    }
    // Each video waiting on BCN is its own item ("Video 2" when they owe several).
    const toReview = owed.videos.filter((v) => v.status === 'pending_admin');
    for (const v of toReview) {
      items.push({
        key: `video:${key}:${slotOf(v)}`,
        kind: 'video_review',
        title: `Review ${name}'s ${many ? `Video ${slotOf(v)}` : 'video'}`,
        detail: null,
        since: v.submitted_at,
        ...at,
      });
    }
    if (toReview.length === 0 && script && owesVideo(owed) && due && due < today) {
      items.push({
        key: `chase_video:${key}`,
        kind: 'chase_video',
        title: `Chase ${name}: video overdue`,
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
      title: `${b.brandName} asked for changes on ${nameOf.get(a.creator_id) ?? 'a creator'}'s ${a.stage_label.toLowerCase()}`,
      detail: a.brand_note ? `“${a.brand_note}”` : null,
      since: a.responded_at ?? a.created_at,
      creatorId: a.creator_id,
      ...base(a.brief_id, 'actions'),
    });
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

  return rankInbox(items);
}
