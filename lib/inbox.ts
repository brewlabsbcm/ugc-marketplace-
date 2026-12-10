/**
 * Admin's Inbox: every kind of thing that needs BCN, how long each has
 * waited, and when it counts as overdue. Pure, no server imports, so the
 * ranking is unit tested (inbox.test.ts) and client components can use the
 * labels. The rows themselves are gathered in lib/data/inbox.ts.
 */

export type InboxKind =
  | 'application'
  | 'lead'
  | 'brand_signup'
  | 'counter_offer'
  | 'invoice'
  | 'request'
  | 'brand_message'
  | 'creator_message'
  | 'applicants'
  | 'no_pay'
  | 'send_agreement'
  | 'check_signed'
  | 'chase_agreement'
  | 'ship'
  | 'script'
  | 'video_review'
  | 'chase_video'
  | 'brand_changes'
  | 'brand_comment'
  | 'send_offer'
  | 'product_back'
  | 'pay';

/** How long each kind can wait before it's overdue, in days after it
 *  started waiting. Kinds with a fixed due date (a chase) set their own. */
export const INBOX_GRACE_DAYS: Record<InboxKind, number> = {
  application: 3,
  lead: 1,
  brand_signup: 1,
  // A counter-offer sets its own deadline (dueAt): the offer's.
  counter_offer: 2,
  // Paid within 15 days of the invoice; checking it shouldn't take more than 2.
  invoice: 2,
  request: 2,
  brand_message: 1,
  creator_message: 1,
  applicants: 3,
  no_pay: 0,
  send_agreement: 3,
  check_signed: 2,
  // An agreement out this long without a signed copy needs chasing.
  chase_agreement: 5,
  ship: 3,
  script: 3,
  video_review: 2,
  chase_video: 0,
  brand_changes: 2,
  // A brand comment is a note to pass on, or a question to answer.
  brand_comment: 1,
  // The brand said yes to a creator: BCN offers next.
  send_offer: 1,
  // A dropped creator's product, on its way back.
  product_back: 7,
  // Creators are told payment follows within 15 days.
  pay: 15,
};

/** Grouping for the filter chips, in the order a brief moves. */
export const INBOX_GROUPS: { key: string; label: string; kinds: InboxKind[] }[] = [
  { key: 'new', label: 'Applications and leads', kinds: ['application', 'lead', 'brand_signup'] },
  { key: 'brands', label: 'Brands', kinds: ['request', 'brand_message', 'brand_changes', 'brand_comment'] },
  { key: 'creators', label: 'Creator messages', kinds: ['creator_message'] },
  { key: 'casting', label: 'Casting and offers', kinds: ['applicants', 'no_pay', 'counter_offer', 'send_offer'] },
  { key: 'agreements', label: 'Agreements', kinds: ['send_agreement', 'check_signed', 'chase_agreement'] },
  { key: 'production', label: 'Shipping & script', kinds: ['ship', 'script', 'product_back'] },
  { key: 'videos', label: 'Videos', kinds: ['video_review', 'chase_video'] },
  { key: 'payments', label: 'Invoices', kinds: ['invoice', 'pay'] },
];

export interface InboxItem {
  key: string;
  kind: InboxKind;
  /** What to do, e.g. "Review Aanya Kapoor's video". */
  title: string;
  /** A line of context: a quote, a count, a date. */
  detail: string | null;
  brandName: string;
  briefTitle: string;
  briefId: string;
  brandId: string;
  creatorId?: string;
  /** For invoices: the campaign it covers. */
  campaignId?: string;
  href: string;
  /** When it started waiting on BCN. */
  since: string;
  /** Overrides since + grace, for items with their own due date. */
  dueAt?: string;
}

export interface RankedInboxItem extends InboxItem {
  ageDays: number;
  /** Whole days past due; 0 when not overdue. */
  overdueDays: number;
}

const DAY = 86_400_000;

export function dueDateOf(item: InboxItem): Date {
  if (item.dueAt) return new Date(item.dueAt);
  return new Date(new Date(item.since).getTime() + INBOX_GRACE_DAYS[item.kind] * DAY);
}

/** Overdue first (most overdue at the top), then the longest waiting. */
export function rankInbox(items: InboxItem[], now: Date = new Date()): RankedInboxItem[] {
  return items
    .map((item) => {
      const ageDays = Math.max(0, Math.floor((now.getTime() - new Date(item.since).getTime()) / DAY));
      const pastDue = now.getTime() - dueDateOf(item).getTime();
      const overdueDays = pastDue > 0 ? Math.max(1, Math.floor(pastDue / DAY)) : 0;
      return { ...item, ageDays, overdueDays };
    })
    .sort((a, b) => b.overdueDays - a.overdueDays || a.since.localeCompare(b.since));
}

/** "Today", "1 day", "6 days". */
export function ageLabel(days: number): string {
  if (days === 0) return 'Today';
  return `${days} day${days === 1 ? '' : 's'}`;
}
