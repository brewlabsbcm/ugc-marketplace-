import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { Invoice, Payment } from '@/lib/types';

/**
 * Payments (migration 0057): invoices and what was paid, for any period,
 * brand or campaign. One invoice per creator per campaign; a payment is the
 * bank transfer recorded against it (and later, a payout).
 */

export type Period = 'this_month' | 'last_month' | 'quarter' | 'fy' | 'all' | 'custom';
export const PERIOD_LABEL: Record<Period, string> = {
  this_month: 'This month',
  last_month: 'Last month',
  quarter: 'This quarter',
  fy: 'This financial year',
  all: 'All time',
  custom: 'Pick dates',
};

/** [from, to) as yyyy-mm-dd, in India's calendar. Financial year: April to March. */
export function periodRange(p: Period, from?: string, to?: string, today = new Date()): { from: string | null; to: string | null } {
  const ist = new Date(today.getTime() + 5.5 * 3_600_000);
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth();
  const d = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 1)).toISOString().slice(0, 10);
  switch (p) {
    case 'this_month':
      return { from: d(y, m), to: d(y, m + 1) };
    case 'last_month':
      return { from: d(y, m - 1), to: d(y, m) };
    case 'quarter': {
      // Indian financial quarters (Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar) line up with calendar quarters.
      const start = m - (m % 3);
      return { from: d(y, start), to: d(y, start + 3) };
    }
    case 'fy': {
      const startYear = m >= 3 ? y : y - 1;
      return { from: d(startYear, 3), to: d(startYear + 1, 3) };
    }
    case 'custom':
      return { from: from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : null, to: to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null };
    default:
      return { from: null, to: null };
  }
}

export interface PaymentRow {
  invoice: Invoice;
  payment: Payment | null;
  creatorName: string;
  campaignId: string;
  campaignName: string;
  brandId: string;
  brandName: string;
}

export interface PaymentsView {
  missing: boolean;
  rows: PaymentRow[];
  total: number;
  sums: { toPay: number; toPayCount: number; returnedCount: number; paidInPeriod: number; paidCount: number; avgDays: number | null };
  months: { label: string; amount: number; count: number }[];
  byBrand: { brandName: string; campaigns: number; creators: number; amount: number }[];
}

const STATES = { to_pay: ['sent', 'approved'], returned: ['returned'], paid: ['paid'] } as const;
export type PaymentsTab = keyof typeof STATES | 'reports';

export async function getPayments(opts: { tab: PaymentsTab; period: Period; from?: string; to?: string; brandId?: string; campaignId?: string; q?: string; page: number; perPage?: number; all?: boolean }): Promise<PaymentsView> {
  const admin = createAdminClient();
  const empty: PaymentsView = { missing: false, rows: [], total: 0, sums: { toPay: 0, toPayCount: 0, returnedCount: 0, paidInPeriod: 0, paidCount: 0, avgDays: null }, months: [], byBrand: [] };
  const range = periodRange(opts.period, opts.from, opts.to);

  // Every invoice that isn't void: small at today's scale, and the totals,
  // chart and brand table all need the whole set for the period anyway.
  const { data: invoices, error } = await admin.from('invoices').select('*').neq('status', 'void').order('sent_at', { ascending: false }).limit(5000);
  if (error) return { ...empty, missing: isMissingSchema(error) };
  const all = (invoices ?? []) as Invoice[];
  const { data: payments } = all.length ? await admin.from('payments').select('*').in('invoice_id', all.map((i) => i.id)) : { data: [] };
  const payBy = new Map(((payments ?? []) as Payment[]).map((p) => [p.invoice_id, p]));

  const campaignIds = [...new Set(all.map((i) => i.campaign_id))];
  const creatorIds = [...new Set(all.map((i) => i.creator_id))];
  const [{ data: campaigns }, { data: creators }] = await Promise.all([
    campaignIds.length ? admin.from('campaigns').select('id, name, brand_id').in('id', campaignIds) : Promise.resolve({ data: [] as { id: string; name: string; brand_id: string }[] }),
    creatorIds.length ? admin.from('creators').select('id, full_name').in('id', creatorIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  const brandIds = [...new Set((campaigns ?? []).map((c) => c.brand_id))];
  const { data: brands } = brandIds.length ? await admin.from('brands').select('id, name').in('id', brandIds) : { data: [] as { id: string; name: string }[] };
  const cMap = new Map((campaigns ?? []).map((c) => [c.id, c]));
  const bMap = new Map((brands ?? []).map((b) => [b.id, b.name]));
  const nMap = new Map((creators ?? []).map((c) => [c.id, c.full_name]));

  const toRow = (i: Invoice): PaymentRow => {
    const c = cMap.get(i.campaign_id);
    return { invoice: i, payment: payBy.get(i.id) ?? null, creatorName: nMap.get(i.creator_id) ?? 'Unknown creator', campaignId: i.campaign_id, campaignName: c?.name ?? 'Campaign', brandId: c?.brand_id ?? '', brandName: bMap.get(c?.brand_id ?? '') ?? '' };
  };
  let rows = all.map(toRow);
  if (opts.brandId) rows = rows.filter((r) => r.brandId === opts.brandId);
  if (opts.campaignId) rows = rows.filter((r) => r.campaignId === opts.campaignId);
  const q = (opts.q ?? '').trim().toLowerCase();
  if (q) rows = rows.filter((r) => r.creatorName.toLowerCase().includes(q) || r.invoice.number.toLowerCase().includes(q) || r.campaignName.toLowerCase().includes(q));

  const inRange = (date: string | null | undefined) => Boolean(date) && (!range.from || date! >= range.from) && (!range.to || date! < range.to);
  const paidRows = rows.filter((r) => r.payment && r.payment.status === 'paid' && inRange(r.payment.paid_on));
  const toPayRows = rows.filter((r) => r.invoice.status === 'sent' || r.invoice.status === 'approved');
  const days = paidRows.filter((r) => r.payment).map((r) => (Date.parse(r.payment!.paid_on) - Date.parse(r.invoice.sent_at.slice(0, 10))) / 86_400_000);

  // Paid per month for the last 12 months (whatever the period), for the chart.
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, k) => {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + k, 1));
    const key = dt.toISOString().slice(0, 7);
    const these = rows.filter((r) => r.payment?.status === 'paid' && r.payment.paid_on.startsWith(key));
    return { label: dt.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }), amount: these.reduce((s, r) => s + r.payment!.amount, 0), count: these.length };
  });

  const brandAgg = new Map<string, { brandName: string; campaigns: Set<string>; creators: Set<string>; amount: number }>();
  for (const r of paidRows) {
    const a = brandAgg.get(r.brandId) ?? { brandName: r.brandName, campaigns: new Set(), creators: new Set(), amount: 0 };
    a.campaigns.add(r.campaignId);
    a.creators.add(r.invoice.creator_id);
    a.amount += r.payment!.amount;
    brandAgg.set(r.brandId, a);
  }

  const listed =
    opts.tab === 'reports'
      ? []
      : opts.tab === 'paid'
        ? paidRows.sort((a, b) => (b.payment!.paid_on > a.payment!.paid_on ? 1 : -1))
        : rows.filter((r) => (STATES[opts.tab as keyof typeof STATES] as readonly string[]).includes(r.invoice.status) && (opts.tab !== 'returned' || inRange(r.invoice.decided_at?.slice(0, 10) ?? r.invoice.sent_at.slice(0, 10)) || opts.period === 'all'));
  const per = opts.perPage ?? 10;
  return {
    missing: false,
    rows: opts.all ? listed : listed.slice((opts.page - 1) * per, opts.page * per),
    total: listed.length,
    sums: {
      toPay: toPayRows.reduce((s, r) => s + r.invoice.total, 0),
      toPayCount: toPayRows.length,
      returnedCount: rows.filter((r) => r.invoice.status === 'returned').length,
      paidInPeriod: paidRows.reduce((s, r) => s + r.payment!.amount, 0),
      paidCount: paidRows.length,
      avgDays: days.length ? Math.round((days.reduce((s, d) => s + d, 0) / days.length) * 10) / 10 : null,
    },
    months,
    byBrand: [...brandAgg.values()].map((a) => ({ brandName: a.brandName, campaigns: a.campaigns.size, creators: a.creators.size, amount: a.amount })).sort((a, b) => b.amount - a.amount),
  };
}

/** For "Check and pay": was the creator's bank account changed in the last 30 days? */
export async function recentBankChanges(creatorIds: string[]): Promise<Set<string>> {
  if (!creatorIds.length) return new Set();
  const { data } = await createAdminClient().from('creator_payout_details').select('creator_id, bank_changed_at').in('creator_id', creatorIds);
  const cutoff = Date.now() - 30 * 86_400_000;
  return new Set((data ?? []).filter((r) => r.bank_changed_at && Date.parse(r.bank_changed_at) > cutoff).map((r) => r.creator_id));
}
