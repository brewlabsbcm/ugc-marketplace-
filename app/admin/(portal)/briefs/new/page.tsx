import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AdminNewBrief from '@/components/admin/AdminNewBrief';
import { requireCapability } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'New brief · blackcoffee network' };

/** `?brand=` preselects the brand, for the New brief button on a brand's
 *  own page. */
export default async function NewBriefPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ brand?: string; campaign?: string }> }) {
  const searchParams = await searchParamsPromise;
  await requireCapability('campaigns.create');

  const brands = (await getBrands()).filter((b) => b.status === 'active').sort((a, b) => a.name.localeCompare(b.name));
  // ?campaign= (Add a brief, on a campaign): the brief goes into it, for its brand.
  const { data: campaign } = searchParams.campaign
    ? await createAdminClient().from('campaigns').select('id, name, brand_id, due_on, status').eq('id', searchParams.campaign).maybeSingle()
    : { data: null };
  if (campaign && (campaign.status === 'completed' || campaign.status === 'cancelled')) redirect(`${ROUTES.admin.campaigns}/${campaign.id}`);
  const wanted = campaign?.brand_id ?? searchParams.brand;
  const initialBrandId = brands.some((b) => b.id === wanted) ? wanted : undefined;

  return (
    <AdminShell
      pageTitle="New brief"
      pageSub={campaign?.name}
      back={campaign ? { href: `${ROUTES.admin.campaigns}/${campaign.id}`, label: campaign.name } : undefined}
    >
      {campaign && (
        <nav className={styles.stepTabs} aria-label="Steps">
          <span aria-current="step">Brief</span>
          <span>Creators</span>
        </nav>
      )}
      <AdminNewBrief brands={brands.map((b) => ({ id: b.id, name: b.name }))} initialBrandId={initialBrandId} campaignId={campaign?.id} campaignDue={campaign?.due_on} />
    </AdminShell>
  );
}
