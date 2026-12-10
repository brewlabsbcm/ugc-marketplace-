import BrandShell from '@/components/brand/BrandShell';
import RequestCampaign from '@/components/brand/RequestCampaign';
import { requireBrand } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Request a campaign · blackcoffee network' };

export default async function BrandRequestPage() {
  await requireBrand();
  return (
    <BrandShell pageTitle="Request a campaign" back={{ href: ROUTES.brand.campaigns, label: 'Campaigns' }}>
      <RequestCampaign />
    </BrandShell>
  );
}
