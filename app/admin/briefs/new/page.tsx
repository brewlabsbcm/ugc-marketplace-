import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import NewBriefForm from '@/components/admin/NewBriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getBrands } from '@/lib/data/brand';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee. UGC' };

/** `?brand=` preselects the brand, for the New brief button on a brand's
 *  own page. */
export default async function NewBriefPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ brand?: string }> }) {
  const searchParams = await searchParamsPromise;
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const brands = (await getBrands()).filter((b) => b.status === 'active').sort((a, b) => a.name.localeCompare(b.name));
  const initialBrandId = brands.some((b) => b.id === searchParams.brand) ? searchParams.brand : undefined;

  return (
    <AdminShell
      pageTitle="New brief"
      pageSub="Write a brief for a brand. Then shortlist creators or share it with creators from the brief."
      sessionEmail={session.email}
    >
      <NewBriefForm brands={brands.map((b) => ({ id: b.id, name: b.name }))} initialBrandId={initialBrandId} />
    </AdminShell>
  );
}
