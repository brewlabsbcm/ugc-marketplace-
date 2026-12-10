import { NextResponse, type NextRequest } from 'next/server';
import { getAdminSession } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
import { getPayments, PERIOD_LABEL, type PaymentsTab, type Period } from '@/lib/data/payments';

/**
 * Payments as CSV: exactly the rows the page shows for the same filters,
 * every page of them. Invoice numbers, dates, amounts, GST and UTRs; no PAN
 * or bank numbers (those stay on the invoice, for owners).
 */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) return new NextResponse('Sign in again.', { status: 401 });
  // The same people who may open the Payments page.
  if (!can(session.role, 'payments.record')) return new NextResponse(null, { status: 404 });

  const sp = request.nextUrl.searchParams;
  const tab = (['to_pay', 'returned', 'paid'] as PaymentsTab[]).find((t) => t === sp.get('tab')) ?? 'paid';
  const period = (Object.keys(PERIOD_LABEL) as Period[]).find((p) => p === sp.get('period')) ?? 'fy';
  const view = await getPayments({ tab, period, from: sp.get('from') ?? undefined, to: sp.get('to') ?? undefined, brandId: sp.get('brand') || undefined, q: sp.get('q') ?? undefined, page: 1, all: true });

  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    // Quoted, and a leading = + - @ neutralised so a spreadsheet never runs it as a formula.
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const header = ['Invoice number', 'Invoice date', 'Creator', 'Campaign', 'Brand', 'Subtotal', 'GST', 'Total', 'Status', 'Paid on', 'UTR', 'Sent back because'];
  const lines = view.rows.map((r) =>
    [r.invoice.number, r.invoice.issued_on, r.creatorName, r.campaignName, r.brandName, r.invoice.subtotal, r.invoice.gst_amount, r.invoice.total, r.invoice.status, r.payment?.paid_on ?? '', r.payment?.reference ?? '', r.invoice.return_reason ?? '']
      .map(cell)
      .join(',')
  );
  const csv = [header.map(cell).join(','), ...lines].join('\r\n');
  const name = `bcn-payments-${tab}-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse('﻿' + csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
  });
}
