import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefOverview from '@/components/admin/BriefOverview';
import BriefForm from '@/components/admin/BriefForm';
import BriefActions from '@/components/admin/BriefActions';
import BriefTabs from '@/components/admin/BriefTabs';
import BriefThread from '@/components/admin/BriefThread';
import BriefTimeline from '@/components/admin/BriefTimeline';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { getBrief, getApplicationsForBrief } from '@/lib/data/brief';
import { getInboxItems } from '@/lib/data/inbox';
import { getBriefMessages, getBriefTimeline, getReferenceFiles } from '@/lib/data/operations';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brief · blackcoffee. UGC' };

export default async function EditBriefPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ id: string; briefId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [found, rows, categories, inbox, applications, messages, timeline, referenceFiles] = await Promise.all([
    getBrief(params.briefId),
    getCreatorQueue(),
    getCategories(),
    getInboxItems(),
    getApplicationsForBrief(params.briefId),
    getBriefMessages(createAdminClient(), params.briefId),
    getBriefTimeline(params.briefId),
    getReferenceFiles([params.briefId]),
  ]);
  // A brand's draft isn't BCN's to see until it's sent.
  if (!found || found.brand.id !== params.id || found.brief.review_status === 'draft') notFound();

  const approvedCreators = rows.filter((c) => c.status === 'approved');
  const pendingItems = inbox.filter((item) => item.briefId === found.brief.id);
  const tab = searchParams.tab === 'actions' || searchParams.tab === 'timeline' ? searchParams.tab : 'brief';

  return (
    <AdminShell pageTitle={found.brief.title} pageSub={found.brand.name} sessionEmail={session.email}>
      <BriefOverview
        brief={found.brief}
        shortlist={found.shortlist}
        pendingItems={pendingItems}
        admins={ADMIN_EMAILS}
      />
      <BriefTabs
        initialTab={tab}
        waitingCount={applications.length}
        timeline={<BriefTimeline briefId={found.brief.id} brandId={found.brand.id} entries={timeline} />}
        brief={
          <>
          <BriefThread
            briefId={found.brief.id}
            brandId={found.brand.id}
            brandName={found.brand.name}
            messages={messages}
          />
          <BriefForm
            brandId={found.brand.id}
            briefId={found.brief.id}
            initialValues={{
              title: found.brief.title,
              message: found.brief.message,
              deliverables: found.brief.deliverables,
              deadline: found.brief.deadline,
              requiredPlatform: found.brief.required_platform,
              targetCategoryIds: found.targetCategoryIds,
              creatorPay: found.creatorPay,
            }}
            categories={categories}
            origin={found.brief.origin}
            reviewStatus={found.brief.review_status}
            openForApplications={found.brief.open_for_applications}
            acceptedCount={found.shortlist.filter((s) => s.decision === 'accepted').length}
            createdAt={found.brief.created_at}
            brandAsk={{
              creatorsNeeded: found.brief.creators_needed,
              videosNeeded: found.brief.videos_needed,
              maxBudget: found.brief.max_budget,
              estimatedPay: found.brief.estimated_pay,
              contentFormat: found.brief.content_format,
              productNeeded: found.brief.product_needed,
              productDetails: found.brief.product_details,
              productUnits: found.brief.product_units,
              productReturn: found.brief.product_return,
              referenceLinks: found.brief.reference_links ?? [],
              referenceFiles: referenceFiles[params.briefId] ?? [],
            }}
          />
          </>
        }
        actions={
          <BriefActions
            briefId={found.brief.id}
            brandId={found.brand.id}
            shortlist={found.shortlist}
            approvedCreators={approvedCreators}
            categories={categories}
            applications={applications}
            creatorsNeeded={found.brief.creators_needed}
            openForApplications={found.brief.open_for_applications}
          />
        }
      />
    </AdminShell>
  );
}
