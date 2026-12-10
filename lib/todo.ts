/**
 * Admin's To-do, from docs/BCN_BUILD_PROMPT.md ("To-do"): a list for the
 * signed-in person only, grouped by what to do, never by internal kind.
 * Decide now, Overdue, and Waiting on others (collapsed). One row each, one
 * main button. Counts are for actionable items only. Executors see their own
 * campaigns; a Super Admin sees their own plus unowned ones; Finance + HR
 * sees payments and invoices only. No imports of the server: pure and tested.
 */
import type { InboxKind, RankedInboxItem } from '@/lib/inbox';
import { appearsInTodoOf, type StaffRole } from '@/lib/permissions';

export type TodoGroup = 'overdue' | 'decide' | 'waiting';

/** Things BCN has already done and is waiting on someone else for. */
const WAITING_KINDS: readonly InboxKind[] = ['chase_agreement', 'chase_video'];

/** Money kinds: what Finance + HR sees. */
const MONEY_KINDS: readonly InboxKind[] = ['invoice', 'pay'];

/** The one button on each row, in plain verbs. */
export const BUTTON_LABEL: Record<InboxKind, string> = {
  application: 'Review application',
  lead: 'Open enquiry',
  brand_signup: 'Open brand',
  counter_offer: 'Answer',
  invoice: 'Check invoice',
  request: 'Review request',
  brand_message: 'Reply',
  creator_message: 'Reply',
  applicants: 'Shortlist',
  no_pay: 'Set the amount',
  send_agreement: 'Send agreement',
  check_signed: 'Check signed copy',
  chase_agreement: 'Chase',
  ship: 'Ship product',
  script: 'Open script',
  video_review: 'Review video',
  chase_video: 'Chase',
  brand_changes: 'See changes',
  brand_comment: 'Read comment',
  send_offer: 'Send offer',
  product_back: 'Check it is back',
  pay: 'Record payment',
};

export interface TodoTransfer {
  id: string;
  campaignId: string;
  campaignName: string;
  fromEmail: string;
  toEmail: string;
  /** Their names, when known. */
  fromName?: string;
  toName?: string;
  /** When the request was made. */
  since: string;
}

export interface TodoRow {
  key: string;
  title: string;
  /** Brand and campaign or brief, one line. */
  where: string;
  ageDays: number;
  button: string;
  href: string;
  group: TodoGroup;
  overdueDays: number;
  /** A hand-over waiting for this person to accept or decline. */
  transferId?: string;
}

export interface TodoView {
  decide: TodoRow[];
  overdue: TodoRow[];
  waiting: TodoRow[];
  /** Counts only actionable things: overdue plus decide now. */
  count: number;
}

export type OwnerOf = (item: RankedInboxItem) => string | null;

/**
 * Whether this item belongs on this person's list. `ownerOf` gives the
 * owner's email of the campaign behind an item, or null if it has none.
 */
export function itemVisibleTo(role: StaffRole, email: string, item: RankedInboxItem, ownerOf: OwnerOf): boolean {
  if (role === 'finance_hr') return MONEY_KINDS.includes(item.kind);
  const owner = ownerOf(item);
  // An item with no campaign yet (a new application, an enquiry) has no owner: Super Admin and Executors both see it.
  if (item.briefId === '' || item.briefId === undefined) return true;
  return appearsInTodoOf(role, email.toLowerCase(), { ownerId: owner ? owner.toLowerCase() : null });
}

const ageOf = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));

export function buildTodo(args: {
  role: StaffRole;
  email: string;
  items: RankedInboxItem[];
  ownerOf: OwnerOf;
  transfers: TodoTransfer[];
  now?: Date;
}): TodoView {
  const now = args.now ?? new Date();
  const me = args.email.toLowerCase();
  const rows: TodoRow[] = [];

  for (const item of args.items) {
    if (!itemVisibleTo(args.role, me, item, args.ownerOf)) continue;
    const waiting = WAITING_KINDS.includes(item.kind);
    const group: TodoGroup = waiting ? 'waiting' : item.overdueDays > 0 ? 'overdue' : 'decide';
    rows.push({
      key: item.key,
      title: item.title,
      where: [item.brandName, item.briefTitle].filter(Boolean).join(' · '),
      ageDays: item.ageDays,
      button: BUTTON_LABEL[item.kind],
      href: item.href,
      group,
      overdueDays: item.overdueDays,
    });
  }

  // Pending hand-overs appear for both people. Finance + HR never owns campaigns, so never has one.
  if (args.role !== 'finance_hr') {
    for (const t of args.transfers) {
      if (t.toEmail.toLowerCase() === me) {
        rows.push({
          key: `transfer:${t.id}`,
          title: `${t.fromName ?? t.fromEmail.split('@')[0]} wants to hand you a campaign`,
          where: t.campaignName,
          ageDays: ageOf(t.since, now),
          button: 'Answer',
          href: `/admin/campaigns/${t.campaignId}`,
          group: 'decide',
          overdueDays: 0,
          transferId: t.id,
        });
      } else if (t.fromEmail.toLowerCase() === me) {
        rows.push({
          key: `transfer:${t.id}`,
          title: `Waiting for ${t.toName ?? t.toEmail.split('@')[0]} to accept your hand-over`,
          where: t.campaignName,
          ageDays: ageOf(t.since, now),
          button: 'Open campaign',
          href: `/admin/campaigns/${t.campaignId}`,
          group: 'waiting',
          overdueDays: 0,
          transferId: t.id,
        });
      }
    }
  }

  const byAge = (a: TodoRow, b: TodoRow) => b.overdueDays - a.overdueDays || b.ageDays - a.ageDays;
  const overdue = rows.filter((r) => r.group === 'overdue').sort(byAge);
  const decide = rows.filter((r) => r.group === 'decide').sort(byAge);
  const waiting = rows.filter((r) => r.group === 'waiting').sort(byAge);
  return { overdue, decide, waiting, count: overdue.length + decide.length };
}
