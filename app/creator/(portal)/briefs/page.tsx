import Link from 'next/link';
import CreatorShell from '@/components/creator/CreatorShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { getMyCampaignMoney, getMyOffers } from '@/lib/data/creatorMoney';
import { creatorCampaignOverviewPath, ROUTES } from '@/lib/routes';
import MyBriefs from '@/components/creator/MyBriefs';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs } from '@/lib/data/deliverable';
import styles from '@/components/creator/Offers.module.css';

export const metadata = { title: 'My work · blackcoffee network' };

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Offers waiting, every campaign the creator is on (one invoice each), and each brief's own page. */
export default async function CreatorCampaignsPage() {
  const creator = await requireCreator();
  const [briefs, { offers }, { campaigns }] = await Promise.all([getMyBriefs(), getMyOffers(creator.id), getMyCampaignMoney(creator)]);

  return (
    <CreatorShell
      pageTitle="My work"
      actions={
        <>
          <Button href={ROUTES.creator.videos} size="small" variant="secondary">
            Approved work
          </Button>
          <Button href={ROUTES.creator.offers} size="small" variant={offers.length ? 'primary' : 'secondary'}>
            {offers.length ? `Offers (${offers.length})` : 'Offers'}
          </Button>
        </>
      }
    >
      {/* One job, one row. A campaign card only when it holds several briefs, or the work ended. */}
      {campaigns.some((c) => c.lines.length > 1 || c.ended) && (
        <section className={`${styles.list} ${styles.spaced}`} aria-label="Your campaigns">
          {campaigns.filter((c) => c.lines.length > 1 || c.ended).map((c) => {
            const videos = c.lines.reduce((s, l) => s + l.pieces, 0);
            const approved = c.lines.reduce((s, l) => s + Math.min(l.approved, l.pieces), 0);
            return (
              <Link key={c.campaignId} href={creatorCampaignOverviewPath(c.campaignId)} className={styles.card}>
                <div className={styles.from}>{c.brandName}</div>
                <div className={styles.title}>{c.campaignName}</div>
                <p className={styles.meta}>
                  {c.lines.length} brief{c.lines.length === 1 ? '' : 's'} · {inr(c.total)} ·{' '}
                  <StatusPill status={c.payment ? 'approved' : 'pending'} tone={c.payment ? 'success' : approved >= videos ? 'info' : 'neutral'} label={c.ended ? 'Ended' : c.payment ? 'Paid' : c.invoice && c.invoice.status !== 'returned' ? 'Invoice sent' : c.invoice?.status === 'returned' ? 'Invoice sent back' : c.canInvoice ? 'Ready to invoice' : `${approved} of ${videos} approved`} />
                </p>
              </Link>
            );
          })}
        </section>
      )}
      <MyBriefs briefs={briefs} />
    </CreatorShell>
  );
}
