import AdminShell from '@/components/admin/AdminShell';
import CreatorQueue from '@/components/admin/CreatorQueue';
import AllCreators from '@/components/admin/AllCreators';
import CreatorsTabs from '@/components/admin/CreatorsTabs';
import { requireAdmin } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';

export const metadata = { title: 'Creators · blackcoffee network' };

export default async function AdminCreatorsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const tab = (await searchParams).tab === 'all' ? 'all' : 'applications';

  const [rows, categories] = await Promise.all([getCreatorQueue(), getCategories()]);
  const applications = rows.filter((c) => c.status === 'applied' || c.status === 'in_review').length;

  return (
    <AdminShell pageTitle="Creators" pageSub="Review new applicants, or browse everyone on the roster.">
      <CreatorsTabs active={tab} applications={applications} />
      {tab === 'applications' ? <CreatorQueue rows={rows} /> : <AllCreators rows={rows} categories={categories} />}
    </AdminShell>
  );
}
