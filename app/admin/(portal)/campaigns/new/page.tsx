import AdminShell from '@/components/admin/AdminShell';
import CampaignForm from '@/components/admin/campaigns/CampaignForm';
import { requireAdmin } from '@/lib/admin/guard';
import { getBrandOptions } from '@/lib/data/campaigns';
import { getStaffList } from '@/lib/data/staff';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New campaign · blackcoffee network' };

/** ?brand= preselects the brand (New campaign on a brand's page). */
export default async function NewCampaignPage({ searchParams: sp }: { searchParams: Promise<{ brand?: string }> }) {
  const session = await requireAdmin();
  const params = await sp;
  const [brands, { staff }] = await Promise.all([getBrandOptions(), getStaffList()]);

  return (
    <AdminShell
      pageTitle="New campaign"
      pageSub="One brand, one budget, one deadline. Then add its briefs: one per kind of video. Each creator on a brief gets their own offer."
      back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}
    >
      <CampaignForm
        brands={brands}
        staff={staff.map((s) => ({ email: s.email, name: s.name }))}
        sessionEmail={session.email}
        initial={{ brandId: brands.some((b) => b.id === params.brand) ? params.brand : '' }}
      />
    </AdminShell>
  );
}
