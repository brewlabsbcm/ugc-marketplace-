import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandShortlist from '@/components/brand/BrandShortlist';
import { getBrandDashboard } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Dashboard · blackcoffee. UGC' };

export default async function BrandDashboardPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  return (
    <BrandShell
      pageTitle={found.brand.name}
      pageSub="Your briefs. Accept or reject each shortlisted creator."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email}
    >
      <BrandShortlist briefs={found.briefs} />
    </BrandShell>
  );
}
