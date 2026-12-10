import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { agreementReminderEmail, offerClosingEmail, workDueEmail } from '@/lib/emails/creator';
import { todayIST } from '@/lib/dates';
import { paidWork } from '@/lib/pieces';
import { dueDate } from '@/lib/domain/schedule';

type Admin = ReturnType<typeof createAdminClient>;
const DAY = 86_400_000;

const istDay = (offset: number) => new Date(Date.now() + 5.5 * 3_600_000 + offset * DAY).toISOString().slice(0, 10);
const readable = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const closesAt = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** How many times this exact email went to this creator about this brief, since a date. The email log is the record, so a reminder is never sent twice. */
async function sentCount(admin: Admin, creatorId: string, briefId: string, subject: string, since?: string): Promise<number> {
  let q = admin.from('email_log').select('id', { count: 'exact', head: true }).eq('creator_id', creatorId).eq('brief_id', briefId).eq('subject', subject);
  if (since) q = q.gte('created_at', since);
  const { count, error } = await q;
  // If the log can't be read, say it was sent: missing a reminder beats sending it every day.
  return error ? Number.POSITIVE_INFINITY : (count ?? 0);
}

async function send(admin: Admin, creatorId: string, briefId: string, mail: { subject: string; html: string }): Promise<boolean> {
  const contact = await getCreatorContact(admin, creatorId);
  if (!contact?.email) return false;
  return sendEmail(contact.email, mail.subject, mail.html, { context: { briefId, creatorId } });
}

/**
 * The daily reminders to creators (run by /api/cron/offers, after offers past
 * their deadline are closed). Only on live campaigns, never to a creator
 * BCN dropped. Each is checked against the email log first:
 *   - an offer closing in the next 24 hours: once per offer;
 *   - an agreement sent 3 days ago and not signed: every 3 days, 3 times at most;
 *   - work due tomorrow: once; work past its due date: every 3 days, 3 times at most.
 */
export async function sendReminders(): Promise<{ offers: number; agreements: number; work: number }> {
  const admin = createAdminClient();
  const sent = { offers: 0, agreements: 0, work: 0 };
  const { data: live } = await admin.from('campaigns').select('id').eq('status', 'live');
  const liveIds = (live ?? []).map((c) => c.id);
  if (!liveIds.length) return sent;
  const { data: briefs } = await admin.from('briefs').select('id, title, campaign_id').in('campaign_id', liveIds);
  if (!briefs?.length) return sent;
  const briefById = new Map(briefs.map((b) => [b.id, b]));
  const briefIds = briefs.map((b) => b.id);
  const { data: dropRows } = await admin.from('campaign_creators').select('campaign_id, creator_id, dropped_at').in('campaign_id', liveIds).not('dropped_at', 'is', null);
  const dropped = new Set((dropRows ?? []).map((d) => `${d.campaign_id}:${d.creator_id}`));
  const isDropped = (briefId: string, creatorId: string) => dropped.has(`${briefById.get(briefId)?.campaign_id}:${creatorId}`);
  const threeDaysAgo = new Date(Date.now() - 3 * DAY).toISOString();

  // Offers closing within a day. Each 48-hour offer crosses this window on exactly one daily run.
  const { data: offers } = await admin
    .from('brief_creator_tracking')
    .select('brief_id, creator_id, offer_expires_at, offer_sent_at')
    .in('brief_id', briefIds)
    .eq('offer_state', 'offered')
    .gt('offer_expires_at', new Date().toISOString())
    .lte('offer_expires_at', new Date(Date.now() + DAY).toISOString());
  for (const o of offers ?? []) {
    const title = briefById.get(o.brief_id)!.title;
    const mail = offerClosingEmail('', title, closesAt(o.offer_expires_at!));
    if (isDropped(o.brief_id, o.creator_id) || (await sentCount(admin, o.creator_id, o.brief_id, mail.subject, o.offer_sent_at ?? undefined)) > 0) continue;
    const contact = await getCreatorContact(admin, o.creator_id);
    if (contact?.email && (await sendEmail(contact.email, mail.subject, offerClosingEmail(contact.fullName, title, closesAt(o.offer_expires_at!)).html, { context: { briefId: o.brief_id, creatorId: o.creator_id } }))) sent.offers++;
  }

  const { data: links } = await admin
    .from('brief_creators')
    .select('brief_id, creator_id, mou_sent_at, signed_mou_uploaded_at, mou_received_at, finalized_at, completed_at, video_due_date')
    .in('brief_id', briefIds)
    .eq('decision', 'accepted');

  // The day before the agreement's own due date, once, whether or not three days have passed.
  const { data: plans } = await admin.from('brief_plan').select('brief_id, final_delivery_on').in('brief_id', briefIds);
  const dueSoon = new Set((plans ?? []).filter((p) => dueDate('agreement', p.final_delivery_on) === istDay(1)).map((p) => p.brief_id));
  for (const l of links ?? []) {
    if (!dueSoon.has(l.brief_id) || !l.mou_sent_at || l.mou_received_at || l.signed_mou_uploaded_at || isDropped(l.brief_id, l.creator_id)) continue;
    const title = briefById.get(l.brief_id)!.title;
    if ((await sentCount(admin, l.creator_id, l.brief_id, agreementReminderEmail('', title).subject, new Date(Date.now() - DAY).toISOString())) > 0) continue;
    const contact = await getCreatorContact(admin, l.creator_id);
    if (contact?.email && (await send(admin, l.creator_id, l.brief_id, agreementReminderEmail(contact.fullName, title)))) sent.agreements++;
  }

  // Agreements sent and not signed.
  for (const l of links ?? []) {
    if (!l.mou_sent_at || l.mou_received_at || l.finalized_at || l.signed_mou_uploaded_at || l.completed_at) continue;
    if (Date.parse(l.mou_sent_at) > Date.now() - 3 * DAY || isDropped(l.brief_id, l.creator_id)) continue;
    const title = briefById.get(l.brief_id)!.title;
    const subject = agreementReminderEmail('', title).subject;
    if ((await sentCount(admin, l.creator_id, l.brief_id, subject, threeDaysAgo)) > 0) continue;
    if ((await sentCount(admin, l.creator_id, l.brief_id, subject)) >= 3) continue;
    const contact = await getCreatorContact(admin, l.creator_id);
    if (contact?.email && (await send(admin, l.creator_id, l.brief_id, agreementReminderEmail(contact.fullName, title)))) sent.agreements++;
  }

  // Work due tomorrow, or past its date, from someone who still owes some.
  const tomorrow = istDay(1);
  const today = todayIST();
  const due = (links ?? []).filter((l) => l.video_due_date && !l.completed_at && (l.video_due_date === tomorrow || l.video_due_date < today) && !isDropped(l.brief_id, l.creator_id));
  if (due.length) {
    const ids = [...new Set(due.map((d) => d.brief_id))];
    const [{ data: deals }, { data: work }] = await Promise.all([
      admin.from('brief_creator_tracking').select('*').in('brief_id', ids).eq('offer_state', 'accepted'),
      admin.from('deliverables').select('brief_id, creator_id, status').in('brief_id', ids).eq('type', 'video'),
    ]);
    for (const l of due) {
      const deal = (deals ?? []).find((d) => d.brief_id === l.brief_id && d.creator_id === l.creator_id);
      const w = deal ? paidWork(deal) : { videos: 1, statics: 0 };
      // Sent and not sent back counts as delivered: what is waiting on BCN is BCN's.
      const delivered = (work ?? []).filter((x) => x.brief_id === l.brief_id && x.creator_id === l.creator_id && x.status !== 'rejected').length;
      if (delivered >= w.videos + w.statics) continue;
      const overdue = l.video_due_date! < today;
      const title = briefById.get(l.brief_id)!.title;
      const subject = workDueEmail('', title, readable(l.video_due_date!), overdue).subject;
      if (overdue ? (await sentCount(admin, l.creator_id, l.brief_id, subject, threeDaysAgo)) > 0 || (await sentCount(admin, l.creator_id, l.brief_id, subject)) >= 3 : (await sentCount(admin, l.creator_id, l.brief_id, subject)) > 0) continue;
      const contact = await getCreatorContact(admin, l.creator_id);
      if (contact?.email && (await send(admin, l.creator_id, l.brief_id, workDueEmail(contact.fullName, title, readable(l.video_due_date!), overdue)))) sent.work++;
    }
  }
  return sent;
}
