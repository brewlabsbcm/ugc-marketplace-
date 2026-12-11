import Link from 'next/link';
import CreatorShell from '@/components/creator/CreatorShell';
import Button from '@/components/shared/Button';
import SummaryStrip from '@/components/shared/SummaryStrip';
import StatusPill from '@/components/shared/StatusPill';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs, type MyBriefView } from '@/lib/data/deliverable';
import { getMyAdRights } from '@/lib/data/creatorRights';
import AdRights from '@/components/creator/AdRights';
import { creatorCampaignPath, ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import styles from '@/components/creator/Earnings.module.css';

export const metadata = { title: 'Earnings · blackcoffee network' };

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

type Stage = 'paid' | 'invoice_returned' | 'invoice_sent' | 'invoice_needed' | 'in_progress';

function stageOf(b: MyBriefView): Stage {
  if (b.journey.paymentCompletedAt) return 'paid';
  if (b.invoice.sentBack) return 'invoice_returned';
  if (b.invoice.receivedAt) return 'invoice_sent';
  if (b.journey.completedAt) return 'invoice_needed';
  return 'in_progress';
}

const STAGE: Record<Stage, { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' }> = {
  paid: { label: 'Paid', tone: 'success' },
  invoice_returned: { label: 'Sent back', tone: 'warning' },
  invoice_sent: { label: 'Invoice sent', tone: 'info' },
  invoice_needed: { label: 'Send invoice', tone: 'warning' },
  in_progress: { label: 'In progress', tone: 'neutral' },
};

/** What each campaign pays, what's been paid and what's still due, and
 *  which campaigns need an invoice from them. */
export default async function CreatorEarningsPage() {
  const creator = await requireCreator();
  const [all, rights] = await Promise.all([getMyBriefs(), getMyAdRights(creator.id)]);
  const briefs = all.filter((b) => b.decision === 'accepted');

  const total = (filter: (b: MyBriefView) => boolean) => briefs.filter(filter).reduce((sum, b) => sum + (b.pay ?? 0), 0);
  const paid = total((b) => Boolean(b.journey.paymentCompletedAt));
  const due = total((b) => Boolean(b.journey.completedAt) && !b.journey.paymentCompletedAt);
  const upcoming = total((b) => !b.journey.completedAt);
  const needInvoice = briefs.filter((b) => ['invoice_needed', 'invoice_returned'].includes(stageOf(b))).length;

  return (
    <CreatorShell
      pageTitle="Earnings"
      pageSub="BCN pays within 15 days of your invoice."
      actions={
        <Button href={ROUTES.creator.invoices} size="small" variant="secondary">
          Invoices
        </Button>
      }
    >
      <SummaryStrip
        items={[
          { label: 'Paid to you', value: rupees(paid) },
          { label: 'Due to you', value: rupees(due), hot: due > 0 },
          { label: 'Campaigns in progress', value: rupees(upcoming) },
          { label: 'Invoices to send', value: String(needInvoice), hot: needInvoice > 0 },
        ]}
      />

      {briefs.length === 0 ? (
        <div className={styles.empty}>
          <p>No earnings yet.</p>
          <Link href={ROUTES.creator.opportunities}>Find work</Link>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Pay</th>
                <th scope="col">Status</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {briefs.map((b) => {
                const stage = stageOf(b);
                const date =
                  stage === 'paid'
                    ? `Paid ${formatDate(b.journey.paymentCompletedAt!)}`
                    : stage === 'invoice_returned'
                      ? b.invoice.sentBack?.on
                        ? `Sent back ${formatDate(b.invoice.sentBack.on)}`
                        : ''
                      : stage === 'invoice_sent'
                      ? `Invoice ${formatDate(b.invoice.receivedAt!)}`
                      : stage === 'invoice_needed'
                        ? `Done ${formatDate(b.journey.completedAt!)}`
                        : b.journey.videoDueDate
                          ? `Due ${formatDate(b.journey.videoDueDate)}`
                          : '';
                return (
                  <tr key={b.briefId}>
                    <td data-label="Campaign">
                      <Link href={creatorCampaignPath(b.briefId)} className={styles.campaign}>
                        <span className={styles.title}>{b.title}</span>
                        <span className={styles.brand}>{b.brandName}</span>
                      </Link>
                    </td>
                    <td data-label="Pay" className={styles.amount}>
                      {b.pay !== null ? rupees(b.pay) : 'To be confirmed'}
                    </td>
                    <td data-label="Status">
                      {stage === 'invoice_returned' ? (
                        <Link href={ROUTES.creator.invoices} className={styles.action}>
                          Sent back: fix it
                        </Link>
                      ) : stage === 'invoice_needed' ? (
                        <Link href={creatorCampaignPath(b.briefId)} className={styles.action}>
                          Send invoice
                        </Link>
                      ) : (
                        <StatusPill status={stage} tone={STAGE[stage].tone} label={STAGE[stage].label} />
                      )}
                    </td>
                    <td data-label="Date" className={styles.date}>
                      {date}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AdRights rights={rights} />
    </CreatorShell>
  );
}
