import Link from 'next/link';
import BrandShell from '@/components/brand/BrandShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireBrand } from '@/lib/auth/current';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatDate } from '@/lib/utils';
import { getBrandApprovals, getBrandScripts } from '@/lib/data/approvals';
import { BRAND_CAMPAIGN_LABEL, getBrandCampaigns } from '@/lib/data/brandCampaigns';
import { brandCampaignPath, ROUTES } from '@/lib/routes';
import { campaignTone, Progress } from '@/components/brand/CampaignParts';
import styles from '@/components/brand/BrandCampaigns.module.css';

export const metadata = { title: 'Campaigns · blackcoffee network' };

/** Every campaign the brand has with BCN, newest first. Open one for its briefs. */
export default async function BrandCampaignsPage() {
  const brand = await requireBrand();
  const [{ campaigns }, approvals, scripts] = await Promise.all([getBrandCampaigns(brand.id), getBrandApprovals().catch(() => []), getBrandScripts(brand.id).catch(() => [])]);
  // What only the brand can move, said first: everything else is BCN's to do.
  const creatorsWaiting = approvals.filter((a) => a.status === 'pending' && a.stageLabel === 'Creator').length;
  const scriptsWaiting = scripts.filter((s) => s.status === 'pending').length;
  // What the brand has asked for and BCN hasn't turned into a campaign or closed. Its own rows only.
  const { data: requests } = await createAdminClient().from('leads').select('id, message, status, created_at, services').eq('converted_brand_id', brand.id).in('status', ['new', 'contacted']).order('created_at', { ascending: false });
  const asked = (requests ?? []).filter((r) => r.services.includes('Campaign request'));
  const waiting = [creatorsWaiting ? `${creatorsWaiting} creator${creatorsWaiting === 1 ? '' : 's'}` : null, scriptsWaiting ? `${scriptsWaiting} script${scriptsWaiting === 1 ? '' : 's'}` : null].filter(Boolean).join(' and ');

  return (
    <BrandShell
      pageTitle="Campaigns"
      actions={
        <Button href={ROUTES.brand.request} size="small">
          Request a campaign
        </Button>
      }
    >
      {waiting && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
          <p className="text-sm">
            <strong>{waiting}</strong> waiting for your approval. Work on them starts once you answer.
          </p>
          <Button href={ROUTES.brand.approvals} size="small">
            Review
          </Button>
        </div>
      )}
      {asked.length > 0 && (
        <section aria-label="Your requests" className="mb-4 grid gap-2">
          {asked.map((r) => (
            <div key={r.id} className="rounded-lg border bg-card px-4 py-3 text-sm">
              <p className="font-medium">{r.status === 'new' ? 'Request sent. BCN will be in touch.' : 'BCN is working on your request.'}</p>
              <p className="text-muted-foreground">
                {formatDate(r.created_at)} · “{r.message}”
              </p>
            </div>
          ))}
        </section>
      )}
      {campaigns.length === 0 ? (
        <section className={styles.empty}>
          <p className={styles.emptyTitle}>No campaigns yet</p>
          <p className={styles.muted}>Tell BCN what you need and they set it up.</p>
          <Button href={ROUTES.brand.request}>Request a campaign</Button>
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
                <StatusPill status={c.status} tone={c.delivered ? 'success' : campaignTone(c.status)} label={c.delivered ? 'Delivered' : BRAND_CAMPAIGN_LABEL[c.status]} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BrandShell>
  );
}
