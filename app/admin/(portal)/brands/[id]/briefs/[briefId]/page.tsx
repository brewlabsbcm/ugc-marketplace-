import { notFound } from 'next/navigation';
import { can, canDropOrCancel, canRunCampaign } from '@/lib/permissions';
import { getCreatorExtras } from '@/lib/data/creatorExtras';
import AdminShell from '@/components/admin/AdminShell';
import Button from '@/components/shared/Button';
import BriefSlots from '@/components/admin/campaigns/BriefSlots';
import { BriefOffers } from '@/components/admin/campaigns/BriefOffers';
import Applicants from '@/components/admin/campaigns/Applicants';
import BriefForm from '@/components/admin/BriefForm';
import BriefTabs, { type BriefTab } from '@/components/admin/BriefTabs';
import BriefThread from '@/components/admin/BriefThread';
import BriefTimeline from '@/components/admin/BriefTimeline';
import CampaignSheet from '@/components/admin/CampaignSheet';
import CreatorThreads from '@/components/admin/CreatorThreads';
import { getBriefCreatorThreads } from '@/lib/data/creatorMessages';
import { requireAdmin } from '@/lib/admin/guard';
import { requireCampaignView } from '@/lib/admin/scope';
import { getCategories } from '@/lib/data/options';
import { getBrief } from '@/lib/data/brief';
import { getBriefMessages, getBriefTimeline, getReferenceFiles } from '@/lib/data/operations';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStaffList } from '@/lib/data/staff';
import { trackerStage } from '@/lib/tracker';
import { getCampaign } from '@/lib/data/campaigns';
import { addCreatorsPath, ROUTES } from '@/lib/routes';
import styles from '@/components/admin/admin.module.css';
import { Fragment, type ReactNode } from 'react';

export const metadata = { title: 'Campaign · blackcoffee network' };

const TABS: BriefTab[] = ['creators', 'applicants', 'brief', 'timeline', 'messages'];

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
  const isOwner = can(session.role, 'payments.bank_and_pan');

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
  await requireCampaignView(session, brief.campaign_id);
  const [{ detail }, { staff }, extras] = await Promise.all([getCampaign(brief.campaign_id), getStaffList(), getCreatorExtras(brief.id)]);
  const campaign = detail?.campaign ?? null;
  const view = detail?.briefs.find((b) => b.brief.id === brief.id) ?? null;
  // Finance + HR looks; only the owner or a Super Admin changes things.
  const runs = canRunCampaign(session.role, session.email, { ownerId: campaign?.owner_email ?? null });
  const canAct = runs && campaign?.status === 'live' && brief.review_status === 'approved';
  const countered = view?.deals.filter((d) => d.state === 'countered').length ?? 0;
  const addHref = addCreatorsPath(brief.campaign_id, brief.id);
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

  // Older links said ?tab=actions (creators) or ?tab=add (applicants).
  const asked = searchParams.tab === 'actions' ? 'creators' : searchParams.tab === 'add' ? 'applicants' : TABS.find((t) => t === searchParams.tab);
  const tab: BriefTab = beforeCampaign
    ? asked === 'timeline' || asked === 'messages'
      ? asked
      : 'brief'
    : asked ?? 'creators';

  const allTabs: { key: BriefTab; label: string; badge?: number; content: ReactNode }[] = [
    {
      key: 'creators',
      label: view ? `Creators (${view.agreed + view.deals.filter((d) => !d.dropped && d.state !== 'accepted').length + view.reviews.length})` : `Creators (${shortlist.length})`,
      badge: needsUs + countered,
      content: (
        <Fragment key="creators">
        {view && <BriefOffers view={view} canAct={canAct} />}
        <CampaignSheet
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
          extras={extras}
          plan={{
            campaignId: brief.campaign_id,
            finalDelivery: view?.plan?.final_delivery_on ?? brief.deadline,
            paused: campaign?.status === 'paused',
            open: campaign?.status === 'live' || campaign?.status === 'paused',
            scriptNeedsBrand: Boolean(view?.plan?.approve_scripts),
            canDrop: canDropOrCancel(session.role, session.email, { ownerId: campaign?.owner_email ?? null }),
            canPay: can(session.role, 'payments.record'),
            canRun: runs,
          }}
        />
        </Fragment>
      ),
    },
    ...(view
      ? [
          {
            key: 'applicants' as const,
            label: `Applicants (${view.applicants.length})`,
            badge: view.applicants.length,
            content: <Applicants key="applicants" view={view} canAct={canAct} />,
          },
        ]
      : []),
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
              creatorsNeeded: brief.creators_needed,
              videosNeeded: brief.videos_needed,
              staticsNeeded: brief.statics_needed ?? null,
              scriptLink: brief.script_link ?? null,
            }}
            nextHref={addHref}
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
      back={beforeCampaign || !campaign ? { href: ROUTES.admin.briefRequests, label: 'Requests' } : { href: `${ROUTES.admin.campaigns}/${campaign.id}`, label: campaign.name }}
      actions={
        canAct && view && view.slots.free !== 0 ? (
          <Button href={addHref} size="small">
            Add creators
          </Button>
        ) : undefined
      }
    >
      {!beforeCampaign && view && <BriefSlots view={view} campaignLive={canAct} owner={brief.owner_email} staff={staff.filter((m) => m.status === 'active')} />}
      <BriefTabs
        initialTab={tab}
        tabs={beforeCampaign ? allTabs.filter((t) => t.key !== 'creators' && t.key !== 'applicants') : allTabs}
      />
    </AdminShell>
  );
}
