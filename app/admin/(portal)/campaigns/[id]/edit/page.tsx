import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import CampaignForm from '@/components/admin/campaigns/CampaignForm';
import { requireAdmin } from '@/lib/admin/guard';
import { requireCampaignView } from '@/lib/admin/scope';
import { getBrandOptions } from '@/lib/data/campaigns';
import { getStaffList } from '@/lib/data/staff';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit campaign · blackcoffee network' };

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  await requireCampaignView(session, id);
  const admin = createAdminClient();
  const [{ data: c }, { data: finance }, brands, { staff }] = await Promise.all([
    admin.from('campaigns').select('*').eq('id', id).maybeSingle(),
    admin.from('campaign_finance').select('creator_budget, updated_by').eq('campaign_id', id).maybeSingle(),
    getBrandOptions(),
    getStaffList(),
  ]);
  if (!c) notFound();

  return (
    <AdminShell pageTitle={`Edit ${c.name}`} back={{ href: `${ROUTES.admin.campaigns}/${id}`, label: c.name }}>
      <CampaignForm
        campaignId={id}
        brands={brands}
        staff={staff.filter((s) => s.status !== 'deactivated').map((s) => ({ email: s.email, name: s.name }))}
        sessionEmail={session.email}
        initial={{
          brandId: c.brand_id,
          name: c.name,
          startsOn: c.starts_on ?? '',
          dueOn: c.due_on ?? '',
        }}
      />
    </AdminShell>
  );
}
