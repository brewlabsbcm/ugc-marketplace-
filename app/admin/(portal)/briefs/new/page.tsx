import AdminShell from '@/components/admin/AdminShell';
import AdminNewBrief from '@/components/admin/AdminNewBrief';
import { requireAdmin } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee network' };

/** `?brand=` preselects the brand, for the New brief button on a brand's
 *  own page. */
export default async function NewBriefPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ brand?: string; campaign?: string }> }) {
  const searchParams = await searchParamsPromise;
  await requireAdmin();

  const brands = (await getBrands()).filter((b) => b.status === 'active').sort((a, b) => a.name.localeCompare(b.name));
  // ?campaign= (Add a brief, on a campaign): the brief goes into it, for its brand.
  const { data: campaign } = searchParams.campaign
    ? await createAdminClient().from('campaigns').select('id, name, brand_id').eq('id', searchParams.campaign).maybeSingle()
    : { data: null };
  const wanted = campaign?.brand_id ?? searchParams.brand;
  const initialBrandId = brands.some((b) => b.id === wanted) ? wanted : undefined;

  return (
    <AdminShell
      pageTitle={campaign ? `New brief for ${campaign.name}` : 'New brief'}
      pageSub={campaign ? 'One kind of video. Each creator gets their own offer (videos and fee) from the brief.' : 'The same form a brand fills in. It goes straight to Briefs, Active; add creators from the brief.'}
      back={campaign ? { href: `${ROUTES.admin.campaigns}/${campaign.id}`, label: campaign.name } : undefined}
    >
      <AdminNewBrief brands={brands.map((b) => ({ id: b.id, name: b.name }))} initialBrandId={initialBrandId} campaignId={campaign?.id} />
    </AdminShell>
  );
}
