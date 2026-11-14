import AdminShell from '@/components/admin/AdminShell';
import AdminNewBrief from '@/components/admin/AdminNewBrief';
import { requireAdmin } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';

export const metadata = { title: 'New brief · blackcoffee network' };

/** `?brand=` preselects the brand, for the New brief button on a brand's
 *  own page. */
export default async function NewBriefPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ brand?: string }> }) {
  const searchParams = await searchParamsPromise;
  await requireAdmin();

  const brands = (await getBrands()).filter((b) => b.status === 'active').sort((a, b) => a.name.localeCompare(b.name));
  const initialBrandId = brands.some((b) => b.id === searchParams.brand) ? searchParams.brand : undefined;

  return (
    <AdminShell
      pageTitle="New brief"
      pageSub="The same form a brand fills in. It goes straight to Briefs, Active; add creators from the brief."
    >
      <AdminNewBrief brands={brands.map((b) => ({ id: b.id, name: b.name }))} initialBrandId={initialBrandId} />
    </AdminShell>
  );
}
