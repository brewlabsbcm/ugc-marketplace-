import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefSummary from '@/components/admin/BriefSummary';
import BriefForm from '@/components/admin/BriefForm';
import BriefTabs, { type BriefTab } from '@/components/admin/BriefTabs';
import BriefThread from '@/components/admin/BriefThread';
import BriefTimeline from '@/components/admin/BriefTimeline';
import CampaignSheet from '@/components/admin/CampaignSheet';
import CreatorThreads from '@/components/admin/CreatorThreads';
import { getBriefCreatorThreads } from '@/lib/data/creatorMessages';
import { requireAdmin } from '@/lib/admin/guard';
import { getCategories } from '@/lib/data/options';
import { getBrief } from '@/lib/data/brief';
import { getBriefMessages, getBriefTimeline, getReferenceFiles } from '@/lib/data/operations';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStaffList } from '@/lib/data/staff';
import { trackerStage } from '@/lib/tracker';
import { ROUTES } from '@/lib/routes';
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

  const [found, categories, messages, timeline, referenceFiles, creatorThreads] = await Promise.all([
    getBrief(params.briefId, { includeInvoice: isOwner }),
    getCategories(),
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
  const [{ data: campaign }, { staff }] = await Promise.all([
    createAdminClient().from('campaigns').select('id, name, due_on').eq('id', brief.campaign_id).maybeSingle(),
    getStaffList(),
  ]);
  const creatorMessageCount = Object.values(creatorThreads.byCreator).reduce((n, list) => n + list.length, 0);
  const unreadFromCreators = Object.values(creatorThreads.byCreator)
    .flat()
    .filter((m) => m.author === 'creator' && !m.readAt).length;
  const productNeeded = brief.product_needed === true;
  const needsUs = shortlist.filter((s) => s.decision !== 'pending' && trackerStage(s, productNeeded).who === 'bcn').length;
  const isRequest = brief.origin === 'brand' && brief.review_status === 'pending';
  const isReturned = brief.review_status === 'draft' && Boolean(brief.returned_at);
  const isDeclined = brief.origin === 'brand' && brief.review_status === 'declined';
  // Before a request is accepted there are no creators to run yet: just
  // the brief and its activity.
  const beforeCampaign = isRequest || isReturned || isDeclined;

  // Choosing creators happens on the campaign page. Older links said ?tab=actions or ?tab=add: both open the Creators tab.
  const asked = searchParams.tab === 'actions' || searchParams.tab === 'add' ? 'creators' : TABS.find((t) => t === searchParams.tab);
  const tab: BriefTab = beforeCampaign
    ? asked === 'timeline' || asked === 'messages'
      ? asked
      : 'brief'
    : asked ?? 'creators';

  const allTabs: { key: BriefTab; label: string; badge?: number; content: ReactNode }[] = [
    {
      key: 'creators',
      label: `Creators (${shortlist.length})`,
      badge: needsUs,
      content: (
        <CampaignSheet
          key="creators"
          briefId={brief.id}
          brandId={brand.id}
          briefTitle={brief.title}
          brandName={brand.name}
          productNeeded={productNeeded}
          productReturn={brief.product_return === true}
          briefPay={found.creatorPay}
          shortlist={shortlist}
          canSeePayments={isOwner}
          campaignHref={`${ROUTES.admin.campaigns}/${brief.campaign_id}`}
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
              videosNeeded: brief.videos_needed,
              staticsNeeded: brief.statics_needed ?? null,
            }}
            campaignDue={campaign?.due_on ?? null}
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
              staticsNeeded: brief.statics_needed ?? null,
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
    <AdminShell
      pageTitle={brief.title}
      pageSub={campaign && campaign.name !== brief.title ? `${brand.name} · ${campaign.name}` : brand.name}
      back={beforeCampaign || !campaign ? { href: ROUTES.admin.briefRequests, label: 'Requests' } : { href: `${ROUTES.admin.campaigns}/${campaign.id}?tab=briefs`, label: campaign.name }}
    >
      {!beforeCampaign && <BriefSummary brief={brief} shortlist={shortlist} staff={staff.filter((m) => m.status === 'active')} briefPay={found.creatorPay} />}
      <BriefTabs
        initialTab={tab}
        tabs={beforeCampaign ? allTabs.filter((t) => t.key !== 'creators') : allTabs}
      />
    </AdminShell>
  );
}
