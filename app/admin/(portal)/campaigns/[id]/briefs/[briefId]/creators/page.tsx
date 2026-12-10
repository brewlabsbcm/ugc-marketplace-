import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AddCreators from '@/components/admin/campaigns/AddCreators';
import MoneyFirst from '@/components/admin/campaigns/MoneyFirst';
import { requireAdmin } from '@/lib/admin/guard';
import { requireCampaignView } from '@/lib/admin/scope';
import { getCampaign, getRosterLite } from '@/lib/data/campaigns';
import { briefWork, workText } from '@/lib/pieces';
import { adminBriefPath, ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Add creators · blackcoffee network' };

/** A brief's second step: offer some slots to creators BCN chooses, open the rest to apply. */
export default async function AddCreatorsPage({ params, searchParams }: { params: Promise<{ id: string; briefId: string }>; searchParams: Promise<{ creator?: string }> }) {
  const session = await requireAdmin();
  const [{ id, briefId }, sp] = await Promise.all([params, searchParams]);
  await requireCampaignView(session, id);
  const { detail } = await getCampaign(id);
  const view = detail?.briefs.find((b) => b.brief.id === briefId);
  if (!detail || !view) notFound();
  const briefHref = adminBriefPath(detail.brand.id, briefId);
  const campaignHref = `${ROUTES.admin.campaigns}/${id}`;
  // A request not accepted yet, or a campaign that isn't running, has nothing to add creators to.
  if (view.brief.review_status !== 'approved') redirect(briefHref);
  if (detail.campaign.status !== 'live') redirect(campaignHref);

  const roster = await getRosterLite();
  const unavailable: Record<string, string> = {};
  for (const p of detail.people) {
    if (p.dropped) unavailable[p.creator.id] = 'Dropped from this campaign';
    else if (p.invoice && ['sent', 'approved', 'paid'].includes(p.invoice.status)) unavailable[p.creator.id] = 'Already invoiced this campaign';
  }

  return (
    <AdminShell
      pageTitle="Add creators"
      pageSub={[view.brief.title, `${workText(briefWork(view.brief))} per creator`, view.brief.deadline ? `due ${formatDate(view.brief.deadline)}` : null].filter(Boolean).join(' · ')}
      back={{ href: campaignHref, label: detail.campaign.name }}
    >
      <nav className={styles.stepTabs} aria-label="Steps">
        <Link href={`${briefHref}?tab=brief`}>Brief</Link>
        <span aria-current="step">Creators</span>
      </nav>
      <MoneyFirst view={view} />
      {/* A new key once money is saved, so the offer rows start from the new amounts. */}
      <AddCreators
        key={view.money ? `${view.money.content_fee_per_video}-${view.money.ad_rights_fee}-${view.money.posting_fee}` : 'none'}
        view={view}
        roster={roster}
        unavailable={unavailable}
        preselect={sp.creator ?? null}
        budgetLeft={detail.budget === null ? null : detail.budget - (detail.stats?.committed ?? 0) - detail.offered}
        briefHref={`${briefHref}?tab=creators`}
        editHref={`${briefHref}?tab=brief`}
        campaignHref={campaignHref}
      />
    </AdminShell>
  );
}
