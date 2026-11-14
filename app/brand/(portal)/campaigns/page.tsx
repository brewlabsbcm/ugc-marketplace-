import Link from 'next/link';
import BrandShell from '@/components/brand/BrandShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireBrand } from '@/lib/auth/current';
import { BRAND_CAMPAIGN_LABEL, getBrandCampaigns } from '@/lib/data/brandCampaigns';
import { brandCampaignPath, ROUTES } from '@/lib/routes';
import { campaignTone, Progress } from '@/components/brand/CampaignParts';
import styles from '@/components/brand/BrandCampaigns.module.css';

export const metadata = { title: 'Campaigns · blackcoffee network' };

/** Every campaign the brand has with BCN, newest first. Open one for its briefs. */
export default async function BrandCampaignsPage() {
  const brand = await requireBrand();
  const { campaigns } = await getBrandCampaigns(brand.id);

  return (
    <BrandShell
      pageTitle="Campaigns"
      pageSub="Every campaign you have with BCN. Open one to see its briefs, creators and videos."
      actions={
        <>
          <Button href={ROUTES.brand.dashboard} variant="secondary" size="small">
            All briefs
          </Button>
          <Button href={ROUTES.brand.createBrief} size="small">
            Request a campaign
          </Button>
        </>
      }
    >
      {campaigns.length === 0 ? (
        <section className={styles.empty}>
          <p className={styles.emptyTitle}>No campaigns yet</p>
          <p className={styles.muted}>Tell BCN what you need. We review it, pick creators and keep you posted here.</p>
          <Button href={ROUTES.brand.createBrief}>Request a campaign</Button>
        </section>
      ) : (
        <ul className={styles.list}>
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link href={brandCampaignPath(c.id)} className={styles.row}>
                <span className={styles.main}>
                  <span className={styles.title}>{c.name}</span>
                  <span className={styles.muted}>
                    {c.briefs.length} brief{c.briefs.length === 1 ? '' : 's'}
                    {c.creators > 0 ? ` · ${c.creators} creator${c.creators === 1 ? '' : 's'}` : ''}
                    {c.dueOn ? ` · due ${new Date(c.dueOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
                  </span>
                </span>
                <Progress approved={c.videosApproved} wanted={c.videosWanted} />
                <StatusPill status={c.status} tone={campaignTone(c.status)} label={BRAND_CAMPAIGN_LABEL[c.status]} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BrandShell>
  );
}
