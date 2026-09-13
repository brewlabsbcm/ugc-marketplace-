import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefOverview from '@/components/admin/BriefOverview';
import BriefForm from '@/components/admin/BriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { getBrief, getActionRequiredItems } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brief · blackcoffee. UGC' };

export default async function EditBriefPage({ params }: { params: { id: string; briefId: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [found, rows, categories, actionItems] = await Promise.all([
    getBrief(params.briefId),
    getCreatorQueue(),
    getCategories(),
    getActionRequiredItems(),
  ]);
  if (!found || found.brand.id !== params.id) notFound();

  const approvedCreators = rows.filter((c) => c.status === 'approved');
  const pendingItems = actionItems.filter((item) => item.briefId === found.brief.id);

  return (
    <AdminShell pageTitle={found.brief.title} pageSub={found.brand.name} sessionEmail={session.email}>
      <BriefOverview brief={found.brief} shortlist={found.shortlist} pendingItems={pendingItems} />
      <BriefForm
        mode="edit"
        brandId={found.brand.id}
        briefId={found.brief.id}
        initialValues={{
          title: found.brief.title,
          message: found.brief.message,
          creatorIds: found.shortlist.map((s) => s.creatorId),
        }}
        shortlist={found.shortlist}
        approvedCreators={approvedCreators}
        categories={categories}
        sharedAt={found.brief.shared_at}
      />
    </AdminShell>
  );
}
