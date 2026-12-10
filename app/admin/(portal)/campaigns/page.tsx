import Link from 'next/link';
import AdminShell from '@/components/admin/AdminShell';
import Button from '@/components/shared/Button';
import DataTable from '@/components/shared/DataTable';
import Pager from '@/components/shared/Pager';
import StatusPill from '@/components/shared/StatusPill';
import Tabs from '@/components/shared/Tabs';
import { requireAdmin } from '@/lib/admin/guard';
import { visibleCampaignIds } from '@/lib/admin/scope';
import { can } from '@/lib/permissions';
import { CAMPAIGNS_PER_PAGE, NEEDS_0057, getBrandOptions, listCampaigns, type CampaignListRow, type CampaignTab } from '@/lib/data/campaigns';
import { getStaffList } from '@/lib/data/staff';
import { campaignStage, STAGE_LABEL } from '@/lib/campaignStage';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Campaigns · blackcoffee network' };

const TABS: { id: CampaignTab; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'requested', label: 'Requested by brands' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
];

function Meter({ done, of, label, accent }: { done: number; of: number; label: string; accent?: boolean }) {
  const pct = of ? Math.min(100, Math.round((done / of) * 100)) : 0;
  return (
    <div className={styles.meter}>
      <div className={accent ? `${styles.bar} ${styles.barAccent}` : styles.bar}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <span>{label}</span>
    </div>
  );
}

/** Every brand's campaigns, 10 to a page, searched and filtered by the database. */
export default async function CampaignsPage({ searchParams: sp }: { searchParams: Promise<{ tab?: string; q?: string; brand?: string; owner?: string; page?: string }> }) {
  const session = await requireAdmin();
  const params = await sp;
  const only = await visibleCampaignIds(session);
  const tab = TABS.find((t) => t.id === params.tab)?.id ?? 'live';
  const page = Math.max(1, Number(params.page) || 1);
  const [{ rows, total, counts, missing }, brands, { staff }] = await Promise.all([
    listCampaigns({ tab, q: params.q, brandId: params.brand || undefined, owner: params.owner || undefined, page, only }),
    getBrandOptions(),
    getStaffList(),
  ]);

  const href = (over: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams();
    const merged = { tab, q: params.q, brand: params.brand, owner: params.owner, page: undefined as number | undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) next.set(k, String(v));
    const s = next.toString();
    return s ? `${ROUTES.admin.campaigns}?${s}` : ROUTES.admin.campaigns;
  };

  return (
    <AdminShell
      pageTitle="Campaigns"
      actions={
        can(session.role, 'campaigns.create') ? (
          <Button href={ROUTES.admin.newCampaign} size="small">
            New campaign
          </Button>
        ) : undefined
      }
    >
      {missing ? (
        <p className={styles.notice}>{NEEDS_0057}</p>
      ) : (
        <>
          <Tabs label="Campaigns" tabs={TABS.map((t) => ({ label: t.label, href: href({ tab: t.id, page: undefined }), active: t.id === tab, count: counts[t.id], hot: t.id === 'requested' && counts.requested > 0 }))} />
          <form className={styles.filters} action={ROUTES.admin.campaigns}>
            <input type="hidden" name="tab" value={tab} />
            <input className={styles.input} type="search" name="q" defaultValue={params.q ?? ''} placeholder="Search campaigns or brands" aria-label="Search campaigns or brands" />
            <select className={styles.select} name="brand" defaultValue={params.brand ?? ''} aria-label="Brand">
              <option value="">All brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {only === null && (
              <select className={styles.select} name="owner" defaultValue={params.owner ?? ''} aria-label="Run by">
                <option value="">Anyone at BCN</option>
                {staff.map((s) => (
                  <option key={s.email} value={s.email}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <Button type="submit" variant="secondary" size="small">
              Filter
            </Button>
          </form>
          <DataTable<CampaignListRow>
            caption="Campaigns"
            rows={rows}
            empty={<p className={styles.empty}>{params.q || params.brand || params.owner ? 'No campaigns match. Clear a filter.' : 'No campaigns here.'}</p>}
            columns={[
              {
                header: 'Campaign',
                cell: (c) => (
                  <>
                    <Link className={styles.name} href={`${ROUTES.admin.campaigns}/${c.id}`}>
                      {c.name}
                    </Link>
                    <span className={styles.meta}>
                      {c.brandName}
                      {c.stats ? ` · ${c.stats.briefs} brief${c.stats.briefs === 1 ? '' : 's'}` : ''}
                    </span>
                  </>
                ),
              },
              {
                header: 'Stage',
                cell: (c) => {
                  const st = STAGE_LABEL[campaignStage(c, c.stats)];
                  return <StatusPill status={c.status} tone={st.tone} label={st.label} />;
                },
              },
              {
                header: 'Deliverables',
                cell: (c) => (c.stats?.videos_needed ? <Meter done={c.stats.videos_approved} of={c.stats.videos_needed} label={`${c.stats.videos_approved} of ${c.stats.videos_needed} approved`} /> : <span className={styles.meta}>Not set</span>),
              },
              {
                header: 'Payments',
                cell: (c) => (c.stats?.creators ? <Meter accent done={c.stats.creators_paid} of={c.stats.creators} label={`${c.stats.creators_paid} of ${c.stats.creators} paid`} /> : <span className={styles.meta}>No creators yet</span>),
              },
              { header: 'Due', cell: (c) => (c.due_on ? formatDate(c.due_on) : <span className={styles.meta}>No date</span>) },
            ]}
          />
          <Pager total={total} page={page} perPage={CAMPAIGNS_PER_PAGE} href={(p) => href({ page: p })} />
        </>
      )}
    </AdminShell>
  );
}
