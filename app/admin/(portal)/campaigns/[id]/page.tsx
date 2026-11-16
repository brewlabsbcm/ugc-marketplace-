import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import Button from '@/components/shared/Button';
import DataTable from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import SummaryStrip from '@/components/shared/SummaryStrip';
import Tabs from '@/components/shared/Tabs';
import FinalVideos from '@/components/shared/FinalVideos';
import { getFinalVideos } from '@/lib/data/videos';
import InvoiceDocument from '@/components/shared/InvoiceDocument';
import BriefDeals from '@/components/admin/campaigns/BriefDeals';
import { CancelButton, CompleteButton, MakeLiveButton, PauseButton, PayPanel, ReopenButton, ResumeButton } from '@/components/admin/campaigns/CampaignActions';
import { requireAdmin } from '@/lib/admin/guard';
import { NEEDS_0057, getCampaign, getRosterLite, toInvoiceDocument, type PersonView } from '@/lib/data/campaigns';
import { createAdminClient } from '@/lib/supabase/admin';
import { decryptPayoutValue } from '@/lib/payoutCrypto';
import { campaignStage, inr, STAGE_LABEL } from '@/lib/campaignStage';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Campaign · blackcoffee network' };

type Tab = 'overview' | 'briefs' | 'creators' | 'videos' | 'payments';
const THIRTY_DAYS = 30 * 24 * 3_600_000;

/**
 * One campaign, everything in it: where it stands, its briefs and the deal
 * each creator has on them, one row per creator across briefs, and their one
 * invoice and payment. It can't be marked completed while anything is left.
 */
export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { detail, missing } = await getCampaign(id);
  if (missing)
    return (
      <AdminShell pageTitle="Campaign" back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}>
        <p className={styles.notice}>{NEEDS_0057}</p>
      </AdminShell>
    );
  if (!detail) notFound();

  const { campaign: c, brand, finance, stats, blockers, briefs, people } = detail;
  const tab: Tab = (['overview', 'briefs', 'creators', 'videos', 'payments'] as const).find((t) => t === sp.tab) ?? 'overview';
  const base = `${ROUTES.admin.campaigns}/${c.id}`;
  const stage = campaignStage(c, stats);
  const live = c.status === 'live';
  const ready = blockers.open_offers + blockers.unapproved_videos + blockers.unpaid_creators === 0 && people.some((p) => p.total > 0);
  const roster = tab === 'briefs' ? await getRosterLite() : [];
  const briefHref = (briefId: string) => `${ROUTES.admin.brands}/${brand.id}/briefs/${briefId}`;
  const s = stats;

  // Payments tab: bank changes in the last 30 days are flagged before paying.
  const payoutChanged = new Map<string, boolean>();
  if (tab === 'payments' && people.length) {
    const { data } = await createAdminClient().from('creator_payout_details').select('creator_id, bank_changed_at').in('creator_id', people.map((p) => p.creator.id));
    for (const r of data ?? []) payoutChanged.set(r.creator_id, Boolean(r.bank_changed_at && Date.now() - Date.parse(r.bank_changed_at) < THIRTY_DAYS));
  }

  // A paused campaign keeps showing where its work had got to.
  const shown = stage === 'paused' ? campaignStage({ status: 'live' }, stats) : stage;
  const stageIndex = { draft: -1, requested: -1, casting: 0, production: 1, payments: 2, paused: -1, completed: 4, cancelled: -1 }[shown];
  const stages = [
    ['Creators', s ? `${s.videos_placed} of ${s.videos_needed} videos placed` : ''],
    ['Videos', s ? `${s.videos_approved} of ${s.videos_placed} approved` : ''],
    ['Invoices and payment', s ? `${s.creators_paid} of ${s.creators} paid` : ''],
    ['Completed', c.completed_at ? formatDate(c.completed_at) : 'When everyone is paid'],
  ];

  return (
    <AdminShell
      pageTitle={c.name}
      pageSub={
        <>
          <Link className={styles.name} href={`${ROUTES.admin.brands}/${brand.id}`}>
            {brand.name}
          </Link>
          {c.owner_email ? ` · run by ${c.owner_email.split('@')[0]}` : ''}
          {c.due_on ? ` · videos due ${formatDate(c.due_on)}` : ''}
        </>
      }
      back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}
      actions={
        <>
          <Button href={`${base}/edit`} variant="secondary" size="small">
            Edit
          </Button>
          {c.status !== 'completed' && c.status !== 'cancelled' && (
            <Button href={`${ROUTES.admin.briefs}/new?campaign=${c.id}`} size="small">
              Add a brief
            </Button>
          )}
          {['draft', 'requested', 'live', 'paused'].includes(c.status) && !(s?.creators ?? 0) && <CancelButton campaignId={c.id} />}
        </>
      }
    >
      {c.status === 'requested' ? (
        <div className={styles.gate}>
          <div>
            <b>
              {brand.name} asked for this{c.requested_at ? ` on ${formatDate(c.requested_at)}` : ''}
            </b>
            {c.request_note && <p className={styles.meta}>“{c.request_note}”</p>}
          </div>
          <MakeLiveButton campaignId={c.id} />
        </div>
      ) : (
        <>
          <ol className={styles.stages}>
            {stages.map(([label, sub], i) => (
              <li key={label} className={i < stageIndex ? styles.done : i === stageIndex ? styles.now : undefined}>
                {label}
                <small>{sub}</small>
              </li>
            ))}
          </ol>
          {c.status === 'paused' && (
            <div className={styles.gate}>
              <div>
                <b>Paused{c.paused_at ? ` on ${formatDate(c.paused_at)}` : ''}</b>
                <p className={styles.meta}>{c.pause_reason ? `“${c.pause_reason}”. ` : ''}No new offers, and creators can’t accept offers or send videos until you resume. Open offers keep their time.</p>
              </div>
              <ResumeButton campaignId={c.id} />
            </div>
          )}
          {c.status === 'completed' && (
            <div className={styles.gate}>
              <div>
                <b>Completed{c.completed_at ? ` on ${formatDate(c.completed_at)}` : ''}</b>
                <p className={styles.meta}>Closed. Reopen it if more work turns up.</p>
              </div>
              <ReopenButton campaignId={c.id} />
            </div>
          )}
          {c.status === 'live' && (
            <div className={styles.gate}>
              <div>
                <b>{ready ? 'Ready to complete' : 'Not ready to complete'}</b>
                <ul className={styles.gateList}>
                  {(() => {
                    const placed = s?.videos_placed ?? 0;
                    const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
                    const items: [boolean, string][] = [
                      placed === 0 ? [false, 'No videos placed yet'] : blockers.unapproved_videos ? [false, `${n(blockers.unapproved_videos, 'video', 'videos')} still to approve`] : [true, 'All videos approved'],
                      blockers.open_offers ? [false, `${n(blockers.open_offers, 'offer', 'offers')} not settled`] : [true, 'No offers waiting'],
                      people.every((p) => !p.total) ? [false, 'No one to pay yet'] : blockers.unpaid_creators ? [false, `${n(blockers.unpaid_creators, 'creator', 'creators')} still to pay`] : [true, 'Everyone paid'],
                    ];
                    return items.map(([ok, text]) => (
                      <li key={text} className={ok ? `${styles.check} ${styles.checkOk}` : styles.check}>
                        {text}
                      </li>
                    ));
                  })()}
                </ul>
              </div>
              {live && (
                <span className={styles.gateActions}>
                  <CompleteButton campaignId={c.id} ready={ready} />
                  <PauseButton campaignId={c.id} />
                </span>
              )}
            </div>
          )}
        </>
      )}

      <Tabs
        label="Campaign"
        tabs={[
          { label: 'Overview', href: base, active: tab === 'overview' },
          { label: 'Briefs', href: `${base}?tab=briefs`, active: tab === 'briefs', count: briefs.length, hot: briefs.some((b) => b.deals.some((d) => d.state === 'countered')) },
          { label: 'Creators', href: `${base}?tab=creators`, active: tab === 'creators', count: people.length },
          { label: 'Videos', href: `${base}?tab=videos`, active: tab === 'videos', count: s?.videos_approved || undefined },
          { label: 'Payments', href: `${base}?tab=payments`, active: tab === 'payments', hot: people.some((p) => p.invoice?.status === 'sent') },
        ]}
      />

      {tab === 'overview' && (
        <>
          <SummaryStrip
            items={[
              { label: 'Videos approved', value: `${s?.videos_approved ?? 0} of ${s?.videos_needed ?? 0}` },
              { label: 'Creators', value: String(s?.creators ?? 0) + (s?.open_offers ? ` (+${s.open_offers} offers out)` : ''), hot: Boolean(s?.open_offers) },
              { label: 'Committed to creators', value: `${inr(s?.committed ?? 0)}${finance?.creator_budget ? ` of ${inr(finance.creator_budget)}` : ''}`, hot: Boolean(finance?.creator_budget) && (s?.committed ?? 0) > finance!.creator_budget! },
              { label: 'Paid', value: inr(s?.paid_amount ?? 0) },
            ]}
          />
          <h2 className={styles.briefTitle}>Briefs</h2>
          <DataTable
            caption="Briefs in this campaign"
            rows={briefs.map((b) => ({ id: b.brief.id, b }))}
            empty={<p className={styles.empty}>No briefs yet. Add one: one kind of video, with its own creators.</p>}
            columns={[
              {
                header: 'Brief',
                cell: ({ b }) => (
                  <>
                    <Link className={styles.name} href={`${base}?tab=briefs#brief-${b.brief.id}`}>
                      {b.brief.title}
                    </Link>
                    <span className={styles.meta}>{b.brief.open_for_applications ? 'Open to apply' : 'Picked by BCN'}</span>
                  </>
                ),
              },
              { header: 'Placed', cell: ({ b }) => `${b.placed}${b.brief.videos_wanted ? ` of ${b.brief.videos_wanted}` : ''} video${(b.brief.videos_wanted ?? b.placed) === 1 ? '' : 's'}` },
              { header: 'Committed', cell: ({ b }) => <span className={styles.money}>{inr(b.committed)}</span> },
              {
                header: 'Offers',
                cell: ({ b }) => {
                  const asked = b.deals.filter((d) => d.state === 'countered').length;
                  const out = b.deals.filter((d) => d.state === 'offered').length;
                  return asked ? <StatusPill status="countered" tone="warning" label={`${asked} asked for more`} /> : out ? `${out} waiting on creators` : 'None';
                },
              },
            ]}
          />
        </>
      )}

      {tab === 'briefs' &&
        (briefs.length ? (
          briefs.map((b) => <BriefDeals key={b.brief.id} view={b} roster={roster} briefHref={briefHref(b.brief.id)} campaignLive={live} />)
        ) : (
          <p className={styles.notice}>No briefs yet. Add one with “Add a brief” above.</p>
        ))}

      {tab === 'creators' && (
        <DataTable<PersonView & { id: string }>
          caption="Creators in this campaign"
          rows={people.map((p) => ({ ...p, id: p.creator.id }))}
          empty={<p className={styles.empty}>No creators yet. Add them from a brief.</p>}
          columns={[
            {
              header: 'Creator',
              cell: (p) => (
                <>
                  <Link className={styles.name} href={`${ROUTES.admin.creators}/${p.creator.id}`}>
                    {p.creator.name}
                  </Link>
                  {p.creator.instagram && <span className={styles.meta}>@{p.creator.instagram}</span>}
                </>
              ),
            },
            {
              header: 'Their part',
              cell: (p) =>
                p.lines.map((l) => (
                  <span key={l.briefId} className={styles.meta}>
                    {l.title}: {l.state === 'accepted' ? `${l.videos} × ${inr(l.feePerVideo)}` : l.state === 'countered' ? 'asked for more' : 'offer out'}
                  </span>
                )),
            },
            { header: 'Agreement', cell: (p) => (p.agreement?.signed_at ? <StatusPill status="approved" label="Signed" /> : p.total ? <StatusPill status="pending" label="Not signed" /> : 'None') },
            { header: 'Videos', cell: (p) => (p.videos ? `${p.approved} of ${p.videos} approved` : 'None') },
            { header: 'Total', cell: (p) => <span className={styles.money}>{p.total ? inr(p.total) : 'None'}</span> },
          ]}
        />
      )}

      {tab === 'videos' && <FinalVideos groups={await getFinalVideos({ campaignId: c.id })} showBrand={false} showCreator empty="No approved videos in this campaign yet." />}

      {tab === 'payments' && (
        <>
          <p className={styles.hint}>One invoice per creator for the whole campaign. It unlocks for them once all their videos are approved and their PAN, address and bank details are saved.</p>
          <DataTable<PersonView & { id: string }>
            caption="Payments for this campaign"
            rows={people.filter((p) => p.total > 0).map((p) => ({ ...p, id: p.creator.id }))}
            empty={<p className={styles.empty}>Nothing to pay yet.</p>}
            columns={[
              { header: 'Creator', cell: (p) => <span className={styles.name}>{p.creator.name}</span> },
              { header: 'For', cell: (p) => p.lines.filter((l) => l.state === 'accepted').map((l) => <span key={l.briefId} className={styles.meta}>{`${l.videos} × ${l.title}`}</span>) },
              { header: 'Amount', cell: (p) => <span className={styles.money}>{inr(p.invoice?.total ?? p.total)}</span> },
              {
                header: 'Status',
                cell: (p) =>
                  p.payment ? (
                    <StatusPill status="approved" label={`Paid ${formatDate(p.payment.paid_on)}`} />
                  ) : p.invoice?.status === 'sent' ? (
                    <StatusPill status="pending" tone="warning" label={`Invoice ${p.invoice.number} to check`} />
                  ) : p.invoice?.status === 'returned' ? (
                    <StatusPill status="rejected" label="Sent back" />
                  ) : p.approved < p.videos ? (
                    `${p.videos - p.approved} video${p.videos - p.approved === 1 ? '' : 's'} to go`
                  ) : (
                    <StatusPill status="pending" tone="info" label="Can invoice now" />
                  ),
              },
              {
                header: '',
                cell: (p) =>
                  p.invoice?.status === 'sent' ? (
                    <PayPanel
                      invoiceId={p.invoice.id}
                      label="Check and pay"
                      title={`${inr(p.invoice.total)} to ${p.creator.name}`}
                      bankChangedRecently={payoutChanged.get(p.creator.id) ?? false}
                      checks={[
                        { ok: p.invoice.total === p.total + p.invoice.gst_amount, text: `Amount matches the agreed deals, ${inr(p.total)}` },
                        { ok: p.approved >= p.videos, text: 'Every video approved by the brand' },
                        { ok: Boolean((p.invoice.seller as { pan_enc?: string } | null)?.pan_enc), text: 'PAN on the invoice' },
                      ]}
                    >
                      {p.invoice.legacy_file ? (
                        <p className={styles.meta}>
                          Sent before invoices were made by the platform:{' '}
                          <a className={styles.name} href={p.invoice.legacy_file} target="_blank" rel="noopener noreferrer">
                            open their file
                          </a>
                        </p>
                      ) : (
                        <InvoiceDocument data={toInvoiceDocument(p.invoice, c.name, (v) => (v ? String(decryptPayoutValue(v)) : null))} />
                      )}
                    </PayPanel>
                  ) : null,
              },
            ]}
          />
        </>
      )}
    </AdminShell>
  );
}
