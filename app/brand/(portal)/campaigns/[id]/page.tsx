import Link from 'next/link';
import { notFound } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireBrand } from '@/lib/auth/current';
import { BRAND_CAMPAIGN_LABEL, getBrandCampaign, type BrandCampaignBrief } from '@/lib/data/brandCampaigns';
import { brandBriefPath, ROUTES } from '@/lib/routes';
import { campaignTone, Progress } from '@/components/brand/CampaignParts';
import styles from '@/components/brand/BrandCampaigns.module.css';

export const metadata = { title: 'Campaign · blackcoffee network' };

function briefState(b: BrandCampaignBrief): { label: string; tone: 'neutral' | 'warning' | 'info' | 'success' | 'danger' } {
  if (b.reviewStatus === 'draft') return { label: 'Draft, not sent', tone: 'neutral' };
  if (b.reviewStatus === 'pending') return { label: 'With BCN', tone: 'warning' };
  if (b.reviewStatus === 'declined') return { label: 'Declined', tone: 'danger' };
  if (b.creators === 0) return { label: 'Picking creators', tone: 'info' };
  if (b.videosWanted > 0 && b.videosApproved >= b.videosWanted) return { label: 'All videos approved', tone: 'success' };
  return { label: 'Videos in progress', tone: 'info' };
}

/** One campaign: its briefs, who is on them, and how many videos are done. No fees. */
export default async function BrandCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const brand = await requireBrand();
  const { id } = await params;
  const campaign = await getBrandCampaign(brand.id, id);
  if (!campaign) notFound();
  const open = campaign.status !== 'completed' && campaign.status !== 'cancelled';

  return (
    <BrandShell
      pageTitle={campaign.name}
      pageSub={
        <>
          <StatusPill status={campaign.status} tone={campaignTone(campaign.status)} label={BRAND_CAMPAIGN_LABEL[campaign.status]} />
          {campaign.dueOn ? ` Due ${new Date(campaign.dueOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
        </>
      }
      back={{ href: ROUTES.brand.campaigns, label: 'Campaigns' }}
      actions={
        open ? (
          <Button href={`${ROUTES.brand.createBrief}?campaign=${campaign.id}`} size="small">
            Add a brief
          </Button>
        ) : undefined
      }
    >
      <section className={styles.stats} aria-label="Progress">
        <div>
          <span className={styles.statValue}>{campaign.briefs.length}</span>
          <span className={styles.muted}>brief{campaign.briefs.length === 1 ? '' : 's'}</span>
        </div>
        <div>
          <span className={styles.statValue}>{campaign.creators}</span>
          <span className={styles.muted}>creator{campaign.creators === 1 ? '' : 's'} confirmed</span>
        </div>
        <div>
          <span className={styles.statValue}>
            {campaign.videosApproved}
            {campaign.videosWanted > 0 && <span className={styles.statOf}> of {campaign.videosWanted}</span>}
          </span>
          <span className={styles.muted}>videos approved</span>
        </div>
      </section>

      <h2 className={styles.heading}>Briefs</h2>
      <ul className={styles.list}>
        {campaign.briefs.map((b) => {
          const state = briefState(b);
          return (
            <li key={b.id}>
              <Link href={brandBriefPath(b.id)} className={styles.row}>
                <span className={styles.main}>
                  <span className={styles.title}>{b.title}</span>
                  <span className={styles.muted}>
                    {b.creators > 0 ? `${b.creators} creator${b.creators === 1 ? '' : 's'}` : 'No creators yet'}
                    {b.deadline ? ` · due ${new Date(b.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
                  </span>
                </span>
                <Progress approved={b.videosApproved} wanted={b.videosWanted} />
                <StatusPill status={b.reviewStatus} tone={state.tone} label={state.label} />
              </Link>
            </li>
          );
        })}
      </ul>
    </BrandShell>
  );
}
