import { notFound } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireCreator } from '@/lib/auth/current';
import { getMyCampaignMoney } from '@/lib/data/creatorMoney';
import { creatorCampaignPath, ROUTES } from '@/lib/routes';
import { workSum, workTotal } from '@/lib/pieces';
import { formatDate } from '@/lib/utils';
import styles from '@/components/creator/Offers.module.css';

export const metadata = { title: 'Campaign · blackcoffee network' };

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * One campaign, from the creator's side: every brief they're on in it with
 * their deal and how many videos are approved, the one agreement, and the
 * one invoice for all of it. Each brief opens its own page for the script,
 * product and videos.
 */
export default async function CreatorCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const creator = await requireCreator();
  const { id } = await params;
  const { campaigns } = await getMyCampaignMoney(creator);
  const c = campaigns.find((x) => x.campaignId === id);
  if (!c) notFound();

  const videos = c.lines.reduce((s, l) => s + l.pieces, 0);
  const approved = c.lines.reduce((s, l) => s + Math.min(l.approved, l.pieces), 0);
  const invoiced = Boolean(c.invoice && c.invoice.status !== 'returned');
  const stage = c.payment ? 4 : invoiced ? 3 : approved >= videos ? 2 : c.agreementSigned ? 1 : 0;
  const steps = ['Agreement', `Work (${approved} of ${videos})`, 'Invoice', 'Paid'];

  return (
    <CreatorShell pageTitle={c.campaignName} pageSub={`${c.brandName} · ${inr(c.total)}`} back={{ href: ROUTES.creator.briefs, label: 'My work' }}>
      <div className={styles.list}>
        {c.ended && (
          <p className={styles.card}>
            <b>Your work on this campaign has ended.</b> {c.ended.amount > 0 ? (c.ended.paidOn ? `${inr(c.ended.amount)} paid ${formatDate(c.ended.paidOn)}${c.ended.reference ? `, UTR ${c.ended.reference}` : ''}.` : `BCN will pay you ${inr(c.ended.amount)}. No invoice needed.`) : ''}
          </p>
        )}
        {c.campaignStatus === 'paused' && !c.ended && (
          <p className={styles.card}>
            <b>On hold.</b> BCN has paused this campaign and will email you when it resumes.
          </p>
        )}
        {c.campaignStatus === 'cancelled' && (
          <p className={styles.card}>
            <b>Cancelled.</b> BCN closed this campaign.
          </p>
        )}
        {!c.ended && (
        <>
        <ol className={styles.stages}>
          {steps.map((s, i) => (
            <li key={s} className={i < stage ? styles.done : i === stage ? styles.now : undefined}>
              {s}
            </li>
          ))}
        </ol>

        {c.lines.map((l) => (
          <article key={l.briefId} className={styles.card}>
            <h2 className={styles.title}>{l.title}</h2>
            <p className={styles.meta}>
              {workSum(l.work)} = {inr(workTotal(l.work))}
            </p>
            <p className={styles.meta}>
              <StatusPill status={l.approved >= l.pieces ? 'approved' : 'pending'} label={`${Math.min(l.approved, l.pieces)} of ${l.pieces} approved`} />
            </p>
            <div className={styles.actions}>
              <Button href={creatorCampaignPath(l.briefId)} size="small" variant="secondary">
                Open
              </Button>
            </div>
          </article>
        ))}

        <article className={styles.card}>
          <div className={styles.eyebrow}>Agreement</div>
          <p className={styles.meta}>{c.agreementSigned
              ? 'Signed.'
              : c.agreementSent
                ? 'Waiting for your signature. Open a brief above to read and sign it.'
                : 'BCN is preparing it.'}</p>
          <div className={styles.eyebrow}>Invoice</div>
          <p className={styles.meta}>
            {c.payment
              ? `Paid ${formatDate(c.payment.paid_on)}${c.payment.reference ? `, UTR ${c.payment.reference}` : ''}.`
              : invoiced
                ? `Invoice ${c.invoice!.number} sent ${formatDate(c.invoice!.sent_at)}. BCN pays within 15 days.`
                : c.canInvoice
                  ? 'Ready to check and send.'
                  : 'Opens when all your work is approved and your details are complete.'}
          </p>
          <div className={styles.actions}>
            <Button href={ROUTES.creator.invoices} size="small" variant={c.canInvoice && !invoiced ? 'primary' : 'secondary'}>
              {c.canInvoice && !invoiced ? 'Check and send your invoice' : 'See your invoices'}
            </Button>
          </div>
        </article>
        </>
        )}
      </div>
    </CreatorShell>
  );
}
