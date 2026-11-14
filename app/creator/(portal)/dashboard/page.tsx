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

export const metadata = { title: 'Home · blackcoffee network' };

/** An approved creator's home: what to do next. */
export default async function CreatorDashboardPage() {
  const creator = await requireCreator();
  const [briefs, opportunities, payout, address, instagram] = await Promise.all([
    getMyBriefs(),
    getOpportunities(),
    getPayoutDetails(),
    getShippingAddress(),
    getInstagramByCreator([creator.id]),
  ]);
  const openToApply = opportunities.filter((o) => !o.applicationStatus).length;

  return (
    <CreatorShell pageTitle={`Hi, ${creator.full_name.split(' ')[0]}`} pageSub="Here’s what to do next.">
      <GetReady
        state={{
          bank: Boolean(payout?.account_number && payout.ifsc),
          invoiceDetails: Boolean(payout?.legal_name && payout.pan_number && payout.billing_address_line1 && payout.billing_pincode),
          address: Boolean(address),
          instagram: instagram.has(creator.id),
          instagramAvailable: instagramEnabled(),
        }}
      />
      <DashboardOverview briefs={briefs} openToApply={openToApply} />
    </CreatorShell>
  );
}
