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
      pageSub="Offers to answer, and every campaign you’re on. Open one to see what to do next."
      actions={
        <>
          <Button href={ROUTES.creator.videos} size="small" variant="secondary">
            My videos
          </Button>
          <Button href={ROUTES.creator.offers} size="small" variant={offers.length ? 'primary' : 'secondary'}>
            {offers.length ? `Offers (${offers.length})` : 'Offers'}
          </Button>
        </>
      }
    >
      {campaigns.length > 0 && (
        <section className={`${styles.list} ${styles.spaced}`} aria-label="Your campaigns">
          {campaigns.map((c) => {
            const videos = c.lines.reduce((s, l) => s + l.videos, 0);
            const approved = c.lines.reduce((s, l) => s + Math.min(l.approved, l.videos), 0);
            return (
              <Link key={c.campaignId} href={creatorCampaignOverviewPath(c.campaignId)} className={styles.card}>
                <div className={styles.from}>{c.brandName}</div>
                <div className={styles.title}>{c.campaignName}</div>
                <p className={styles.meta}>
                  {c.lines.length} brief{c.lines.length === 1 ? '' : 's'} · {inr(c.total)} ·{' '}
                  <StatusPill status={c.payment ? 'approved' : 'pending'} tone={c.payment ? 'success' : approved >= videos ? 'info' : 'neutral'} label={c.payment ? 'Paid' : c.invoice && c.invoice.status !== 'returned' ? 'Invoice sent' : c.canInvoice ? 'Ready to invoice' : `${approved} of ${videos} videos approved`} />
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
