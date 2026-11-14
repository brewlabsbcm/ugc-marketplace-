import Link from 'next/link';
import AdminShell from '@/components/admin/AdminShell';
import SummaryStrip from '@/components/shared/SummaryStrip';
import Tabs from '@/components/shared/Tabs';
import StatusPill from '@/components/shared/StatusPill';
import PayablesExport from '@/components/admin/PayablesExport';
import { requireAdmin } from '@/lib/admin/guard';
import { getFinance, type Payable } from '@/lib/data/finance';
import { ROUTES } from '@/lib/routes';
import { formatDate, formatINR } from '@/lib/utils';
import styles from '@/components/admin/Finance.module.css';

export const metadata = { title: 'Payments · blackcoffee network' };

const DAY = 86_400_000;
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
const briefHref = (p: { brandId: string; briefId: string }) => `${ROUTES.admin.brands}/${p.brandId}/briefs/${p.briefId}?tab=creators`;

/**
 * Money in one place: who BCN owes and since when, who has sent an
 * invoice, what's been paid, and per campaign what the brand budgeted
 * against what the creators cost. Creators are told they're paid within
 * 15 days of their invoice, so anything past that is flagged.
 */
export default async function FinancePage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireAdmin();
  const view = (await searchParams).view === 'campaigns' ? 'campaigns' : (await searchParams).view === 'paid' ? 'paid' : 'due';
  const { payables, campaigns } = await getFinance();

  const due = payables.filter((p) => p.completedAt && !p.paidAt).sort((a, b) => (a.completedAt! < b.completedAt! ? -1 : 1));
  const paid = payables.filter((p) => p.paidAt).sort((a, b) => (a.paidAt! > b.paidAt! ? -1 : 1));
  const inProgress = payables.filter((p) => !p.completedAt);
  const sum = (list: Payable[]) => list.reduce((s, p) => s + (p.amount ?? 0), 0);
  const late = due.filter((p) => p.invoiceAt && daysSince(p.invoiceAt) > 15).length;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  return (
    <AdminShell
      pageTitle="Payments"
      pageSub="What BCN owes creators, what's been paid, and each campaign's budget against its creator cost."
      actions={due.length > 0 ? <PayablesExport rows={due} /> : undefined}
    >
      <SummaryStrip
        items={[
          { label: 'Owed to creators', value: formatINR(sum(due)), hot: due.length > 0 },
          { label: 'Past 15 days from invoice', value: String(late), hot: late > 0 },
          { label: 'Paid this month', value: formatINR(sum(paid.filter((p) => p.paidAt! >= monthStart))) },
          { label: 'Committed, in progress', value: formatINR(sum(inProgress)) },
        ]}
      />
      <Tabs
        label="Payment views"
        tabs={[
          { label: 'To pay', href: ROUTES.admin.finance, active: view === 'due', count: due.length, hot: due.length > 0 },
          { label: 'Paid', href: `${ROUTES.admin.finance}?view=paid`, active: view === 'paid', count: paid.length },
          { label: 'By campaign', href: `${ROUTES.admin.finance}?view=campaigns`, active: view === 'campaigns' },
        ]}
      />

      {view === 'campaigns' ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Creators</th>
                <th scope="col">Brand budget</th>
                <th scope="col">Creator cost</th>
                <th scope="col">Left</th>
                <th scope="col">Paid so far</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const left = c.brandBudget !== null ? c.brandBudget - c.creatorCost : null;
                return (
                  <tr key={c.briefId}>
                    <td data-label="Campaign">
                      <Link href={briefHref(c)} className={styles.main}>
                        <span className={styles.title}>{c.title}</span>
                        <span className={styles.sub}>{c.brandName}</span>
                      </Link>
                    </td>
                    <td data-label="Creators">{c.creators}</td>
                    <td data-label="Brand budget">{c.brandBudget !== null ? formatINR(c.brandBudget) : 'Not given'}</td>
                    <td data-label="Creator cost">{formatINR(c.creatorCost)}</td>
                    <td data-label="Left" className={left !== null && left < 0 ? styles.negative : undefined}>
                      {left !== null ? formatINR(left) : 'Not known'}
                    </td>
                    <td data-label="Paid so far">{formatINR(c.paid)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <PayableTable rows={view === 'paid' ? paid : due} paidView={view === 'paid'} />
      )}
    </AdminShell>
  );
}

function PayableTable({ rows, paidView }: { rows: Payable[]; paidView: boolean }) {
  if (rows.length === 0) {
    return <p className={styles.empty}>{paidView ? 'No payments marked yet.' : 'Nobody is waiting to be paid.'}</p>;
  }
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Creator</th>
            <th scope="col">Amount</th>
            <th scope="col">{paidView ? 'Paid' : 'Finished'}</th>
            <th scope="col">Invoice</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const lateDays = p.invoiceAt && !p.paidAt ? daysSince(p.invoiceAt) - 15 : 0;
            return (
              <tr key={`${p.briefId}:${p.creatorId}`}>
                <td data-label="Creator">
                  <Link href={briefHref(p)} className={styles.main}>
                    <span className={styles.title}>{p.creatorName}</span>
                    <span className={styles.sub}>
                      {p.brandName} · {p.briefTitle}
                    </span>
                  </Link>
                </td>
                <td data-label="Amount" className={styles.amount}>
                  {p.amount !== null ? formatINR(p.amount) : 'Not set'}
                </td>
                <td data-label={paidView ? 'Paid' : 'Finished'}>
                  {paidView ? formatDate(p.paidAt!) : `${formatDate(p.completedAt!)} (${daysSince(p.completedAt!)} days ago)`}
                </td>
                <td data-label="Invoice">
                  {p.invoiceAt ? (
                    lateDays > 0 ? (
                      <StatusPill status="late" tone="danger" label={`${lateDays} days past 15`} />
                    ) : (
                      <StatusPill status="in" tone="info" label={`In ${formatDate(p.invoiceAt)}`} />
                    )
                  ) : (
                    <StatusPill status="none" tone="neutral" label="Not sent yet" />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
