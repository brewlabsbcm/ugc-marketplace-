import CreatorShell from '@/components/creator/CreatorShell';
import DashboardOverview from '@/components/creator/DashboardOverview';
import { requireCreator } from '@/lib/auth/current';
import { getMyBriefs } from '@/lib/data/deliverable';
import { getOpportunities } from '@/lib/data/opportunities';
import GetReady from '@/components/creator/GetReady';
import { getPayoutDetails } from '@/lib/data/payout';
import { getShippingAddress } from '@/lib/data/address';
import { getInstagramByCreator } from '@/lib/data/instagram';
import { instagramEnabled } from '@/lib/instagram';
import Button from '@/components/shared/Button';
import { getMyOffers } from '@/lib/data/creatorMoney';
import { getMyAdRights } from '@/lib/data/creatorRights';
import { ROUTES } from '@/lib/routes';
import { workTotal } from '@/lib/pieces';
import { formatDate } from '@/lib/utils';
import offerStyles from '@/components/creator/Offers.module.css';

export const metadata = { title: 'Home · blackcoffee network' };

/** An approved creator's home: what to do next. An offer waiting for an
 *  answer comes first, above the set-up checklist and everything else. */
export default async function CreatorDashboardPage() {
  const creator = await requireCreator();
  const [briefs, opportunities, payout, address, instagram, { offers }] = await Promise.all([
    getMyBriefs(),
    getOpportunities(),
    getPayoutDetails(),
    getShippingAddress(),
    getInstagramByCreator([creator.id]),
    getMyOffers(creator.id),
  ]);
  const rightsWaiting = (await getMyAdRights(creator.id)).filter((r) => r.extensions.some((e) => e.state === 'proposed')).length;
  const waiting = offers.filter((o) => o.state === 'offered');
  const openToApply = opportunities.filter((o) => !o.applicationStatus).length;

  return (
    <CreatorShell pageTitle={`Hi, ${creator.full_name.split(' ')[0]}`} >
      {waiting.length > 0 && (
        <section className={`${offerStyles.card} ${offerStyles.spaced}`} aria-label="Offers waiting for you">
          <div className={offerStyles.eyebrow}>{waiting.length === 1 ? 'An offer is waiting for you' : `${waiting.length} offers are waiting for you`}</div>
          <ul className={offerStyles.checklist}>
            {waiting.map((o) => (
              <li key={o.briefId}>
                <span>
                  <b>{o.brandName}</b> · {o.briefTitle}: ₹{workTotal(o.work).toLocaleString('en-IN')}
                  {o.expiresAt ? `, answer by ${formatDate(o.expiresAt)}` : ''}
                </span>
              </li>
            ))}
          </ul>
          <div className={offerStyles.actions}>
            <Button href={ROUTES.creator.offers} size="small">
              See the offer{waiting.length === 1 ? '' : 's'}
            </Button>
          </div>
        </section>
      )}
      {rightsWaiting > 0 && (
        <section className={`${offerStyles.card} ${offerStyles.spaced}`} aria-label="Ad rights">
          <div className={offerStyles.eyebrow}>BCN asks to extend ad rights</div>
          <div className={offerStyles.actions}>
            <Button href={ROUTES.creator.earnings} size="small">
              See what they offer
            </Button>
          </div>
        </section>
      )}
      <GetReady
        state={{
          bank: Boolean(payout?.account_number && payout.ifsc),
          invoiceDetails: Boolean(payout?.legal_name && payout.pan_number && payout.billing_address_line1 && payout.billing_pincode),
          address: Boolean(address),
          instagram: instagram.has(creator.id),
          instagramAvailable: instagramEnabled(),
        }}
      />
      <DashboardOverview briefs={briefs} openToApply={openToApply} waitingOffers={waiting.length} />
    </CreatorShell>
  );
}
