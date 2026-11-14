import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefSummary from '@/components/admin/BriefSummary';
import BriefForm from '@/components/admin/BriefForm';
import BriefActions from '@/components/admin/BriefActions';
import BriefTabs, { type BriefTab } from '@/components/admin/BriefTabs';
import BriefThread from '@/components/admin/BriefThread';
import BriefTimeline from '@/components/admin/BriefTimeline';
import CampaignSheet from '@/components/admin/CampaignSheet';
import CreatorThreads from '@/components/admin/CreatorThreads';
import { getBriefCreatorThreads } from '@/lib/data/creatorMessages';
import { requireAdmin } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { getBrief, getApplicationsForBrief } from '@/lib/data/brief';
import { getBriefMessages, getBriefTimeline, getReferenceFiles } from '@/lib/data/operations';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { trackerStage } from '@/lib/tracker';
import styles from '@/components/admin/admin.module.css';
import { Fragment, type ReactNode } from 'react';

export const metadata = { title: 'Campaign · blackcoffee network' };

const TABS: BriefTab[] = ['creators', 'timeline', 'messages', 'brief'];

export default async function EditBriefPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ id: string; briefId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireAdmin();
  const isOwner = session.role === 'owner';

  const [found, rows, categories, applications, messages, timeline, referenceFiles, creatorThreads] = await Promise.all([
    getBrief(params.briefId, { includeInvoice: isOwner }),
    getCreatorQueue({ status: 'approved' }),
    getCategories(),
    getApplicationsForBrief(params.briefId),
    getBriefMessages(createAdminClient(), params.briefId),
    getBriefTimeline(params.briefId),
    getReferenceFiles([params.briefId]),
    getBriefCreatorThreads(params.briefId),
  ]);
  // A brand's draft isn't BCN's to see until it's sent, unless BCN sent it
  // back to them with questions (migration 0049).
  if (!found || found.brand.id !== params.id) notFound();
  if (found.brief.review_status === 'draft' && !found.brief.returned_at) notFound();

  const { brief, brand, shortlist } = found;
  const creatorMessageCount = Object.values(creatorThreads.byCreator).reduce((n, list) => n + list.length, 0);
  const unreadFromCreators = Object.values(creatorThreads.byCreator)
    .flat()
    .filter((m) => m.author === 'creator' && !m.readAt).length;
  const productNeeded = brief.product_needed === true;
  const approvedCreators = rows;
  const needsUs = shortlist.filter((s) => trackerStage(s, productNeeded).who === 'bcn').length;
  const isRequest = brief.origin === 'brand' && brief.review_status === 'pending';
  const isReturned = brief.review_status === 'draft' && Boolean(brief.returned_at);
  const isDeclined = brief.origin === 'brand' && brief.review_status === 'declined';
  // Before a request is accepted there are no creators to run yet: just
  // the brief and its activity.
  const beforeCampaign = isRequest || isReturned || isDeclined;

  // Adding creators is part of the Creators tab. Older links said
  // ?tab=actions or ?tab=add; ?tab=add still opens the add tools.
  const openAdd = searchParams.tab === 'add';
  const asked =
    searchParams.tab === 'actions' || openAdd ? 'creators' : TABS.find((t) => t === searchParams.tab);
  const tab: BriefTab = beforeCampaign
    ? asked === 'timeline' || asked === 'messages'
      ? asked
      : 'brief'
    : asked ?? 'creators';

  const allTabs: { key: BriefTab; label: string; badge?: number; content: ReactNode }[] = [
    {
      key: 'creators',
      label: `Creators (${shortlist.length})`,
      badge: needsUs + applications.length,
      content: (
        <CampaignSheet
          key="creators"
          briefId={brief.id}
          brandId={brand.id}
          briefTitle={brief.title}
          brandName={brand.name}
          productNeeded={productNeeded}
          productReturn={brief.product_return === true}
          briefVideos={brief.videos_needed}
          briefPay={found.creatorPay}
          shortlist={shortlist}
          canSeePayments={isOwner}
          applicants={applications.length}
          openAdd={openAdd}
          addPanel={
            <BriefActions
              key="add"
              briefId={brief.id}
              brandId={brand.id}
              shortlist={shortlist}
              approvedCreators={approvedCreators}
              categories={categories}
              applications={applications}
              creatorsNeeded={brief.creators_needed}
              openForApplications={brief.open_for_applications}
            />
          }
        />
      ),
    },
    {
      key: 'timeline',
      label: 'Activity',
      content: <BriefTimeline key="timeline" briefId={brief.id} brandId={brand.id} entries={timeline} />,
    },
    {
      key: 'messages',
      label: `Messages${messages.length + creatorMessageCount ? ` (${messages.length + creatorMessageCount})` : ''}`,
      badge: unreadFromCreators,
      content: (
        <div key="messages" className={styles.stack}>
          <section>
            <h2 className={styles.cardTitle}>With {brand.name}</h2>
            <BriefThread briefId={brief.id} brandId={brand.id} brandName={brand.name} messages={messages} />
          </section>
          {!beforeCampaign && (
            <section>
              <h2 className={styles.cardTitle}>With creators</h2>
              <CreatorThreads
                briefId={brief.id}
                brandId={brand.id}
                creators={shortlist.filter((s) => s.decision === 'accepted').map((s) => ({ id: s.creatorId, name: s.fullName }))}
                byCreator={creatorThreads.byCreator}
                available={creatorThreads.available}
              />
            </section>
          )}
        </div>
      ),
    },
    {
      key: 'brief',
      label: isRequest ? 'Brief (review)' : 'Brief',
      content: (
        <Fragment key="brief">
          <BriefForm
            brandId={brand.id}
            briefId={brief.id}
            initialValues={{
              title: brief.title,
              message: brief.message,
              deliverables: brief.deliverables,
              deadline: brief.deadline,
              requiredPlatform: brief.required_platform,
              targetCategoryIds: found.targetCategoryIds,
              creatorPay: found.creatorPay,
              videosNeeded: brief.videos_needed,
            }}
            categories={categories}
            origin={brief.origin}
            reviewStatus={brief.review_status}
            openForApplications={brief.open_for_applications}
            acceptedCount={shortlist.filter((s) => s.decision === 'accepted').length}
            createdAt={brief.created_at}
            returned={isReturned ? { note: brief.return_note, at: brief.returned_at! } : null}
            brandAsk={{
              creatorsNeeded: brief.creators_needed,
              videosNeeded: brief.videos_needed,
              maxBudget: brief.max_budget,
              estimatedPay: brief.estimated_pay,
              contentFormat: brief.content_format,
              productNeeded: brief.product_needed,
              productDetails: brief.product_details,
              productUnits: brief.product_units,
              productReturn: brief.product_return,
              referenceLinks: brief.reference_links ?? [],
              referenceFiles: referenceFiles[params.briefId] ?? [],
            }}
          />
        </Fragment>
      ),
    },
  ];

  return (
    <AdminShell pageTitle={brief.title} pageSub={brand.name}>
      {beforeCampaign ? (
        <div className={styles.card}>
          <p className={styles.cardTitle} style={{ marginBottom: '0.4rem' }}>
            {isRequest ? `New request from ${brand.name}` : isReturned ? `With ${brand.name} for changes` : 'Declined request'}
          </p>
          <p className={styles.muted}>
            {isRequest
              ? 'Read what they asked for below. Accept it to move it to Briefs, Active and start adding creators. If anything is unclear, send it back to the brand with your questions.'
              : isReturned
                ? 'You sent this back with questions. It returns to Briefs, Requests when the brand updates it and sends it again. Their replies show in the messages below.'
                : 'You declined this request and the brand was told. It stays here for the record.'}
          </p>
        </div>
      ) : (
        <BriefSummary brief={brief} shortlist={shortlist} admins={ADMIN_EMAILS} briefPay={found.creatorPay} />
      )}
      <BriefTabs
        initialTab={tab}
        tabs={beforeCampaign ? allTabs.filter((t) => t.key !== 'creators') : allTabs}
      />
    </AdminShell>
  );
}
