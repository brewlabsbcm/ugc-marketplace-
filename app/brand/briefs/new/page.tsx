import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import CreateBriefPanel from '@/components/brand/CreateBriefPanel';
import { getBrandDashboard } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Create Brief · Blackcoffee Creator Network' };

export default async function BrandCreateBriefPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  return (
    <BrandShell
      pageTitle="Create Brief"
      pageSub="Submit a brief request — BCN reviews it before anything goes live."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email}
    >
      <CreateBriefPanel />
    </BrandShell>
  );
}
