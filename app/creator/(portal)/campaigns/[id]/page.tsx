import { notFound } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireCreator } from '@/lib/auth/current';
import { getMyCampaignMoney } from '@/lib/data/creatorMoney';
import { creatorCampaignPath, ROUTES } from '@/lib/routes';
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

  const videos = c.lines.reduce((s, l) => s + l.videos, 0);
  const approved = c.lines.reduce((s, l) => s + Math.min(l.approved, l.videos), 0);
  const invoiced = Boolean(c.invoice && c.invoice.status !== 'returned');
  const stage = c.payment ? 4 : invoiced ? 3 : approved >= videos ? 2 : c.agreementSigned ? 1 : 0;
  const steps = ['Agreement', `Videos (${approved} of ${videos})`, 'Invoice', 'Paid'];

  return (
    <CreatorShell pageTitle={c.campaignName} pageSub={`${c.brandName} · ${c.lines.length} brief${c.lines.length === 1 ? '' : 's'} · ${inr(c.total)} for the campaign, one invoice at the end`} back={{ href: ROUTES.creator.briefs, label: 'My work' }}>
      <div className={styles.list}>
        {c.campaignStatus === 'paused' && (
          <p className={styles.card}>
            <b>On hold.</b> BCN has paused this campaign. Hold off on new work and videos; you’ll get an email when it carries on. Nothing you’ve done is lost.
          </p>
        )}
        {c.campaignStatus === 'cancelled' && (
          <p className={styles.card}>
            <b>Cancelled.</b> BCN closed this campaign.
          </p>
        )}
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
              {l.videos} video{l.videos === 1 ? '' : 's'} × {inr(l.feePerVideo)} = {inr(l.videos * l.feePerVideo)}
            </p>
            <p className={styles.meta}>
              <StatusPill status={l.approved >= l.videos ? 'approved' : 'pending'} label={`${Math.min(l.approved, l.videos)} of ${l.videos} approved`} />
            </p>
            <div className={styles.actions}>
              <Button href={creatorCampaignPath(l.briefId)} size="small" variant="secondary">
                Script, product and videos
              </Button>
            </div>
          </article>
        ))}

        <article className={styles.card}>
          <div className={styles.eyebrow}>Agreement</div>
          <p className={styles.meta}>{c.agreementSigned
              ? 'Signed. One agreement covers every brief in this campaign.'
              : c.agreementSent
                ? 'Waiting for your signature. Open a brief above to read and sign it.'
                : 'BCN is preparing it. You’ll get an email when it’s ready to sign.'}</p>
          <div className={styles.eyebrow}>Invoice</div>
          <p className={styles.meta}>
            {c.payment
              ? `Paid ${formatDate(c.payment.paid_on)}${c.payment.reference ? `, UTR ${c.payment.reference}` : ''}.`
              : invoiced
                ? `Invoice ${c.invoice!.number} sent ${formatDate(c.invoice!.sent_at)}. BCN pays within 15 days.`
                : c.canInvoice
                  ? 'Ready: your invoice is made and waiting for you to check and send.'
                  : 'Unlocks when every video is approved and your details are complete.'}
          </p>
          <div className={styles.actions}>
            <Button href={ROUTES.creator.invoices} size="small" variant={c.canInvoice && !invoiced ? 'primary' : 'secondary'}>
              {c.canInvoice && !invoiced ? 'Check and send your invoice' : 'See your invoices'}
            </Button>
          </div>
        </article>
      </div>
    </CreatorShell>
  );
}
