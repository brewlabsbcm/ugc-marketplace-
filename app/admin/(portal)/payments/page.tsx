import Link from 'next/link';
import { can } from '@/lib/permissions';
import AdminShell from '@/components/admin/AdminShell';
import Button from '@/components/shared/Button';
import { Button as PanelButton } from '@/components/ui/button';
import DataTable from '@/components/shared/DataTable';
import InvoiceDocument from '@/components/shared/InvoiceDocument';
import Pager from '@/components/shared/Pager';
import StatusPill from '@/components/shared/StatusPill';
import SummaryStrip from '@/components/shared/SummaryStrip';
import Tabs from '@/components/shared/Tabs';
import { PayPanel } from '@/components/admin/campaigns/CampaignActions';
import { requireAdmin, requireCapability } from '@/lib/admin/guard';
import { NEEDS_0057, getBrandOptions, toInvoiceDocument, withoutPaymentDetails } from '@/lib/data/campaigns';
import { getPayments, recentBankChanges, PERIOD_LABEL, type PaymentRow, type PaymentsTab, type Period } from '@/lib/data/payments';
import { decryptPayoutValue } from '@/lib/payoutCrypto';
import { inr } from '@/lib/campaignStage';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Payments · blackcoffee network' };

const TABS: { id: PaymentsTab; label: string }[] = [
  { id: 'to_pay', label: 'To pay' },
  { id: 'returned', label: 'Sent back' },
  { id: 'paid', label: 'Paid' },
  { id: 'reports', label: 'Reports' },
];

type Search = {
  tab?: string;
  period?: string;
  from?: string;
  to?: string;
  brand?: string;
  q?: string;
  page?: string;
};

/**
 * Every creator invoice and payment, for any period. One invoice per
 * creator per campaign; paid by bank transfer for now and recorded with the
 * UTR (the record already has room for payouts). Filters live in the
 * address, so a view can be bookmarked or shared, and the CSV is exactly
 * what's on screen.
 */
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const owner = can((await requireCapability('payments.record')).role, 'payments.bank_and_pan');
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.tab)?.id ?? 'to_pay';
  const period = (Object.keys(PERIOD_LABEL) as Period[]).find((p) => p === sp.period) ?? 'fy';
  const page = Math.max(1, Number(sp.page) || 1);
  const [view, brands] = await Promise.all([
    getPayments({
      tab,
      period,
      from: sp.from,
      to: sp.to,
      brandId: sp.brand || undefined,
      q: sp.q,
      page,
    }),
    getBrandOptions(),
  ]);
  const bankChanged = tab === 'to_pay' ? await recentBankChanges(view.rows.map((r) => r.invoice.creator_id)) : new Set<string>();

  const query = (over: Partial<Search>) => {
    const next = new URLSearchParams();
    const merged: Search = {
      tab,
      period,
      from: sp.from,
      to: sp.to,
      brand: sp.brand,
      q: sp.q,
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === 'page' && v === '1')) next.set(k, v);
    return next.toString();
  };
  const href = (over: Partial<Search>) => `${ROUTES.admin.payments}?${query(over)}`;
  const max = Math.max(1, ...view.months.map((m) => m.amount));

  return (
    <AdminShell
      pageTitle="Payments"
      actions={
        // A plain link: Next's own links fetch ahead, which built the file on every visit.
        <PanelButton asChild variant="outline" size="sm">
          <a href={`${ROUTES.admin.payments}/export?${query({ page: undefined })}`} download>
            Download CSV
          </a>
        </PanelButton>
      }
    >
      {view.missing ? (
        <p className={styles.notice}>{NEEDS_0057}</p>
      ) : (
        <>
          <form className={styles.filters} action={ROUTES.admin.payments}>
            <input type="hidden" name="tab" value={tab} />
            <select className={styles.select} name="period" defaultValue={period} aria-label="Period">
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </option>
              ))}
            </select>
            <input className={styles.select} type="date" name="from" defaultValue={sp.from ?? ''} aria-label="From" />
            <input className={styles.select} type="date" name="to" defaultValue={sp.to ?? ''} aria-label="To" />
            <select className={styles.select} name="brand" defaultValue={sp.brand ?? ''} aria-label="Brand">
              <option value="">All brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              className={styles.input}
              type="search"
              name="q"
              defaultValue={sp.q ?? ''}
              placeholder="Creator, campaign or invoice number"
              aria-label="Search"
            />
            <Button type="submit" variant="secondary" size="small">
              Show
            </Button>
          </form>

          <SummaryStrip
            items={[
              {
                label: `To pay now · ${view.sums.toPayCount} invoice${view.sums.toPayCount === 1 ? '' : 's'}`,
                value: inr(view.sums.toPay),
                hot: view.sums.toPayCount > 0,
              },
              {
                label: `${period === 'custom' ? 'Paid in those dates' : `Paid ${PERIOD_LABEL[period].toLowerCase()}`} · ${view.sums.paidCount} payment${view.sums.paidCount === 1 ? '' : 's'}`,
                value: inr(view.sums.paidInPeriod),
              },
              {
                label: 'Sent back',
                value: view.sums.returnedCount ? String(view.sums.returnedCount) : 'None',
              },
              {
                label: 'Average time to pay',
                value: view.sums.avgDays != null ? `${view.sums.avgDays} day${view.sums.avgDays === 1 ? '' : 's'}` : 'No payments yet',
              },
            ]}
          />

          <Tabs
            label="Payments"
            tabs={TABS.map((t) => ({
              label: t.label,
              href: href({ tab: t.id, page: undefined }),
              active: t.id === tab,
              count: t.id === 'to_pay' ? view.sums.toPayCount : t.id === 'returned' ? view.sums.returnedCount : undefined,
              hot: t.id === 'to_pay' && view.sums.toPayCount > 0,
            }))}
          />

          {tab === 'reports' ? (
            <>
              <h2 className={styles.briefTitle}>Paid to creators, the last 12 months</h2>
              {view.months.every((m) => !m.amount) ? (
                <p className={styles.empty}>Nothing paid in the last 12 months.</p>
              ) : (
                <div className={styles.chart} role="img" aria-label="Paid to creators per month">
                  {view.months.map((m) => (
                    <div key={m.label} className={styles.chartCol} title={`${m.label}: ${inr(m.amount)}, ${m.count} invoice${m.count === 1 ? '' : 's'}`}>
                      <span className={styles.chartVal}>{m.amount ? inr(m.amount) : ''}</span>
                      <span
                        className={styles.chartBar}
                        style={{
                          height: `${Math.round((m.amount / max) * 100)}%`,
                        }}
                      />
                      <span className={styles.chartLabel}>{m.label}</span>
                    </div>
                  ))}
                </div>
              )}
              <h2 className={styles.briefTitle}>By brand, {period === 'custom' ? 'in those dates' : PERIOD_LABEL[period].toLowerCase()}</h2>
              <DataTable
                caption="Paid by brand"
                rows={view.byBrand.map((b) => ({ id: b.brandName, ...b }))}
                empty={<p className={styles.empty}>Nothing paid in this period.</p>}
                columns={[
                  {
                    header: 'Brand',
                    cell: (b) => <span className={styles.name}>{b.brandName}</span>,
                  },
                  { header: 'Campaigns', cell: (b) => String(b.campaigns) },
                  { header: 'Creators paid', cell: (b) => String(b.creators) },
                  {
                    header: 'Paid',
                    cell: (b) => <span className={styles.money}>{inr(b.amount)}</span>,
                  },
                ]}
              />
            </>
          ) : (
            <>
              <DataTable<PaymentRow & { id: string }>
                caption="Invoices"
                rows={view.rows.map((r) => ({ ...r, id: r.invoice.id }))}
                empty={
                  <p className={styles.empty}>
                    {tab === 'to_pay' ? 'No invoices to pay.' : 'Nothing in this period.'}
                  </p>
                }
                columns={[
                  {
                    header: 'Creator and campaign',
                    cell: (r) => (
                      <>
                        <span className={styles.name}>{r.creatorName}</span>
                        <span className={styles.meta}>
                          <Link href={`${ROUTES.admin.campaigns}/${r.campaignId}?tab=payments`}>{r.campaignName}</Link> · {r.brandName}
                        </span>
                      </>
                    ),
                  },
                  {
                    header: 'Amount',
                    cell: (r) => <span className={styles.money}>{inr(r.invoice.total)}</span>,
                  },
                  {
                    header: tab === 'paid' ? 'Paid' : 'Invoice',
                    cell: (r) =>
                      tab === 'paid' && r.payment ? (
                        <span className={styles.meta}>
                          {formatDate(r.payment.paid_on)}
                          {r.payment.reference ? ` · UTR ${r.payment.reference}` : ''}
                        </span>
                      ) : tab === 'returned' ? (
                        <>
                          <StatusPill status="rejected" label="Sent back" />
                          <span className={styles.meta}>{r.invoice.return_reason}</span>
                        </>
                      ) : (
                        <span className={styles.meta}>
                          {r.invoice.number} · in {formatDate(r.invoice.sent_at)}
                          {bankChanged.has(r.invoice.creator_id) && <strong className={styles.error}> · bank details changed recently</strong>}
                        </span>
                      ),
                  },
                  {
                    header: '',
                    cell: (r) =>
                      tab === 'to_pay' ? (
                        <PayPanel
                          invoiceId={r.invoice.id}
                          label="Check and pay"
                          title={`${inr(r.invoice.total)} to ${r.creatorName}`}
                          bankChangedRecently={bankChanged.has(r.invoice.creator_id)}
                          checks={[
                            {
                              ok: r.invoice.total === r.invoice.subtotal + r.invoice.gst_amount,
                              text: 'Totals add up',
                            },
                            {
                              ok:
                                Boolean(
                                  (
                                    r.invoice.seller as {
                                      pan_enc?: string;
                                    } | null
                                  )?.pan_enc
                                ) || Boolean(r.invoice.legacy_file),
                              text: 'PAN on the invoice',
                            },
                          ]}
                        >
                          {r.invoice.legacy_file ? (
                            <p className={styles.meta}>
                              Sent before invoices were made by the platform:{' '}
                              <a className={styles.name} href={r.invoice.legacy_file} target="_blank" rel="noopener noreferrer">
                                open their file
                              </a>
                            </p>
                          ) : (
                            <InvoiceDocument data={owner ? toInvoiceDocument(r.invoice, r.campaignName, (v) => (v ? String(decryptPayoutValue(v)) : null)) : withoutPaymentDetails(toInvoiceDocument(r.invoice, r.campaignName, () => null))} />
                          )}
                        </PayPanel>
                      ) : null,
                  },
                ]}
              />
              <Pager total={view.total} page={page} perPage={10} href={(p) => href({ page: String(p) })} />
            </>
          )}
        </>
      )}
    </AdminShell>
  );
}
