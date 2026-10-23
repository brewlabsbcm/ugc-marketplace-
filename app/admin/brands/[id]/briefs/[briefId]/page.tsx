import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefOverview from '@/components/admin/BriefOverview';
import BriefForm from '@/components/admin/BriefForm';
import BriefActions from '@/components/admin/BriefActions';
import BriefTabs from '@/components/admin/BriefTabs';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { getBrief, getActionRequiredItems, getApplicationsForBrief } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brief · blackcoffee. UGC' };

export default async function EditBriefPage({ params }: { params: { id: string; briefId: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [found, rows, categories, actionItems, applications] = await Promise.all([
    getBrief(params.briefId),
    getCreatorQueue(),
    getCategories(),
    getActionRequiredItems(),
    getApplicationsForBrief(params.briefId),
  ]);
  if (!found || found.brand.id !== params.id) notFound();

  const approvedCreators = rows.filter((c) => c.status === 'approved');
  const pendingItems = actionItems.filter((item) => item.briefId === found.brief.id);

  return (
    <AdminShell pageTitle={found.brief.title} pageSub={found.brand.name} sessionEmail={session.email}>
      <BriefOverview brief={found.brief} shortlist={found.shortlist} pendingItems={pendingItems} />
      <BriefTabs
        brief={
          <BriefForm
            mode="edit"
            brandId={found.brand.id}
            briefId={found.brief.id}
            initialValues={{
              title: found.brief.title,
              message: found.brief.message,
              openForApplications: found.brief.open_for_applications,
              deliverables: found.brief.deliverables,
              estimatedPay: found.brief.estimated_pay,
              contentFormat: found.brief.content_format,
              deadline: found.brief.deadline,
              requiredPlatform: found.brief.required_platform,
              targetCategoryIds: found.targetCategoryIds,
            }}
            categories={categories}
            sharedAt={found.brief.shared_at}
            origin={found.brief.origin}
            reviewStatus={found.brief.review_status}
          />
        }
        actions={
          <BriefActions
            briefId={found.brief.id}
            brandId={found.brand.id}
            briefTitle={found.brief.title}
            shortlist={found.shortlist}
            approvedCreators={approvedCreators}
            categories={categories}
            applications={applications}
          />
        }
      />
    </AdminShell>
  );
}
