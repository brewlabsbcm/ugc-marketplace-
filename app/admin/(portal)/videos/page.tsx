import AdminShell from '@/components/admin/AdminShell';
import FinalVideos from '@/components/shared/FinalVideos';
import Button from '@/components/shared/Button';
import { requireAdmin } from '@/lib/admin/guard';
import { visibleCampaignIds } from '@/lib/admin/scope';
import { getBrandOptions } from '@/lib/data/campaigns';
import { getFinalVideos } from '@/lib/data/videos';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Videos · blackcoffee network' };

/** Every final video, brand then campaign then brief, with its link. */
export default async function AdminVideosPage({ searchParams }: { searchParams: Promise<{ brand?: string; q?: string }> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const brands = await getBrandOptions();
  const brandId = brands.find((b) => b.id === sp.brand)?.id;
  const q = (sp.q ?? '').trim().slice(0, 60);
  const groups = await getFinalVideos({ brandId, q: q || undefined, campaignIds: await visibleCampaignIds(session) });

  return (
    <AdminShell pageTitle="Approved work" back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}>
      <form className={styles.filters} method="get">
        <select name="brand" defaultValue={brandId ?? ''} aria-label="Brand" className={styles.input}>
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input name="q" type="search" defaultValue={q} placeholder="Campaign, brief or creator" aria-label="Search videos" className={styles.input} />
        <Button type="submit" variant="secondary" size="small">
          Show
        </Button>
      </form>
      <FinalVideos groups={groups} showBrand showCreator empty="No approved videos match." />
    </AdminShell>
  );
}
