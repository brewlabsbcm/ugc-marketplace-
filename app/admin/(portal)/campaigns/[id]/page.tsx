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
import { SlotMeter } from '@/components/admin/campaigns/SlotBar';
import { DropCreator, SettlementPanel } from '@/components/admin/campaigns/DropCreator';
import { CancelButton, CompleteButton, MakeLiveButton, PauseButton, PayPanel, ReopenButton, ResumeButton } from '@/components/admin/campaigns/CampaignActions';
import { requireAdmin } from '@/lib/admin/guard';
import { NEEDS_0057, getCampaign, toInvoiceDocument, withoutPaymentDetails, type PersonView } from '@/lib/data/campaigns';
import { createAdminClient } from '@/lib/supabase/admin';
import { decryptPayoutValue } from '@/lib/payoutCrypto';
import { campaignStage, inr } from '@/lib/campaignStage';
import { formatDate } from '@/lib/utils';
import { briefWork, workSum, workText } from '@/lib/pieces';
import { slotsText } from '@/lib/slots';
import { addCreatorsPath, adminBriefPath, ROUTES } from '@/lib/routes';
import styles from '@/components/admin/campaigns/campaigns.module.css';

export const metadata = { title: 'Campaign · blackcoffee network' };

type Tab = 'overview' | 'creators' | 'videos' | 'payments';
const THIRTY_DAYS = 30 * 24 * 3_600_000;

/**
 * One campaign, everything in it: where it stands, its briefs and the deal
 * each creator has on them, one row per creator across briefs, and their one
 * invoice and payment. It can't be marked completed while anything is left.
 */
export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const owner = (await requireAdmin()).role === 'owner';
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { detail, missing } = await getCampaign(id);
  if (missing)
    return (
      <AdminShell pageTitle="Campaign" back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}>
        <p className={styles.notice}>{NEEDS_0057}</p>
      </AdminShell>
    );
  if (!detail) notFound();

  const { campaign: c, brand, stats, blockers, briefs, people, budget } = detail;
  const tab: Tab = (['overview', 'creators', 'videos', 'payments'] as const).find((t) => t === sp.tab) ?? 'overview';
  const base = `${ROUTES.admin.campaigns}/${c.id}`;
  const stage = campaignStage(c, stats);
  const live = c.status === 'live';
  const ready = blockers.open_offers + blockers.unapproved_videos + blockers.unpaid_creators === 0 && people.some((p) => p.total > 0 || p.dropped);
  const briefHref = (briefId: string) => adminBriefPath(brand.id, briefId);
  const unfinished = briefs.find((b) => b.unfinished);
  const offered = stats?.offered ?? detail.offered;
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
    ['Creators', s?.creators ? `${s.creators} agreed${s.open_offers ? `, ${s.open_offers} waiting` : ''}` : s?.open_offers ? `${s.open_offers} waiting` : 'None yet'],
    ['Deliverables', s?.videos_placed ? `${s.videos_approved} of ${s.videos_placed} approved` : 'None yet'],
    ['Payments', s?.creators ? `${s.creators_paid} of ${s.creators} paid` : 'None yet'],
    ['Completed', c.completed_at ? formatDate(c.completed_at) : ''],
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
          {c.due_on ? ` · due ${formatDate(c.due_on)}` : ''}
        </>
      }
      back={{ href: ROUTES.admin.campaigns, label: 'Campaigns' }}
      actions={
        <>
          {c.status !== 'completed' && c.status !== 'cancelled' && (
            <Button href={`${base}/edit`} variant="secondary" size="small">
              Edit
            </Button>
          )}
          {c.status !== 'completed' && c.status !== 'cancelled' && (
            <Button href={`${ROUTES.admin.briefs}/new?campaign=${c.id}`} size="small">
              Add brief
            </Button>
          )}
          {['draft', 'requested', 'live', 'paused'].includes(c.status) && !people.some((p) => p.total > 0 || p.dropped) && <CancelButton campaignId={c.id} />}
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
          {(() => {
            // One place to answer a request: the brief. Accepting it makes the campaign live.
            const asked = briefs.find((b) => b.brief.origin === 'brand' && b.brief.review_status === 'pending');
            return asked ? (
              <Button href={briefHref(asked.brief.id)} size="small">
                Review request
              </Button>
            ) : (
              <MakeLiveButton campaignId={c.id} />
            );
          })()}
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
                <p className={styles.meta}>{c.pause_reason ? `“${c.pause_reason}”. ` : ''}Offers and submissions are on hold. Open offers get this time back when you resume.</p>
              </div>
              <ResumeButton campaignId={c.id} />
            </div>
          )}
          {c.status === 'completed' && (
            <div className={styles.gate}>
              <div>
                <b>Completed{c.completed_at ? ` on ${formatDate(c.completed_at)}` : ''}</b>
              </div>
              <ReopenButton campaignId={c.id} />
            </div>
          )}
          {c.status === 'live' && (
            <div className={styles.gate}>
              <div>
                <b>{ready ? 'Ready to close' : 'Before you close'}</b>
                <ul className={styles.gateList}>
                  {(() => {
                    const agreed = s?.creators ?? 0;
                    const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
                    // Only what is left, in the order it happens. A campaign nobody has agreed to has one thing to do, not three.
                    const items: [boolean, string][] =
                      agreed === 0
                        ? [[false, blockers.open_offers ? `${n(blockers.open_offers, 'offer', 'offers')} waiting for an answer` : briefs.length ? 'Add creators' : 'Add a brief']]
                        : [
                            blockers.open_offers ? [false, `${n(blockers.open_offers, 'offer', 'offers')} waiting for an answer`] : [true, 'Offers answered'],
                            blockers.unapproved_videos ? [false, `${n(blockers.unapproved_videos, 'deliverable', 'deliverables')} to approve`] : [true, 'Deliverables approved'],
                            blockers.unpaid_creators ? [false, `${n(blockers.unpaid_creators, 'creator', 'creators')} to pay`] : [true, 'Creators paid'],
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

      {unfinished && (
        <div className={styles.gate}>
          <b>{unfinished.brief.title}: add creators</b>
          <Button href={addCreatorsPath(c.id, unfinished.brief.id)} size="small">
            Continue
          </Button>
        </div>
      )}

      <Tabs
        label="Campaign"
        tabs={[
          { label: 'Overview', href: base, active: tab === 'overview' },
          { label: 'Creators', href: `${base}?tab=creators`, active: tab === 'creators', count: people.length },
          { label: 'Approved work', href: `${base}?tab=videos`, active: tab === 'videos', count: s?.videos_approved || undefined },
          { label: 'Payments', href: `${base}?tab=payments`, active: tab === 'payments', hot: people.some((p) => p.invoice?.status === 'sent') },
        ]}
      />

      {tab === 'overview' && (
        <>
          <SummaryStrip
            items={[
              { label: 'Creators', value: s?.creators ? String(s.creators) : 'None yet' },
              { label: 'Deliverables approved', value: s?.videos_needed ? `${s.videos_approved} of ${s.videos_needed}` : 'None yet' },
              ...(budget !== null
                ? [
                    { label: 'Creator budget', value: inr(budget) },
                    { label: 'Agreed', value: inr(s?.committed ?? 0) },
                    { label: 'Offered', value: inr(offered) },
                    { label: budget - (s?.committed ?? 0) - offered < 0 ? 'Over budget' : 'Left', value: inr(Math.abs(budget - (s?.committed ?? 0) - offered)), hot: budget - (s?.committed ?? 0) - offered < 0 },
                  ]
                : [
                    { label: 'Agreed', value: inr(s?.committed ?? 0) },
                    { label: 'Offered', value: inr(offered) },
                  ]),
              { label: 'Paid', value: inr(s?.paid_amount ?? 0) },
            ]}
          />
          <h2 className={styles.briefTitle}>Briefs</h2>
          <DataTable
            caption="Briefs in this campaign"
            rows={briefs.map((b) => ({ id: b.brief.id, b }))}
            empty={<p className={styles.empty}>No briefs yet.</p>}
            columns={[
              {
                header: 'Brief',
                cell: ({ b }) => (
                  <>
                    <Link className={styles.name} href={briefHref(b.brief.id)}>
                      {b.brief.title}
                    </Link>
                    <span className={styles.meta}>{[workText(briefWork(b.brief)) + ' per creator', b.brief.deadline ? `due ${formatDate(b.brief.deadline)}` : null].filter(Boolean).join(' · ')}</span>
                  </>
                ),
              },
              {
                header: 'Creators',
                cell: ({ b }) => (
                  <>
                    <SlotMeter slots={b.slots} />
                    <span className={styles.meta}>{slotsText(b.slots)}</span>
                  </>
                ),
              },
              { header: 'Applicants', cell: ({ b }) => (b.applicants.length ? String(b.applicants.length) : b.brief.open_for_applications ? 'None yet' : 'Closed') },
              { header: 'Agreed', cell: ({ b }) => <span className={styles.money}>{inr(b.committed)}</span> },
              {
                header: 'Action',
                cell: ({ b }) => {
                  const asked = b.deals.filter((d) => d.state === 'countered').length;
                  if (b.brief.review_status !== 'approved') return b.brief.review_status === 'declined' ? 'Declined' : <Button href={briefHref(b.brief.id)} size="small">Review request</Button>;
                  if (b.unfinished) return <Button href={addCreatorsPath(c.id, b.brief.id)} size="small">Add creators</Button>;
                  return (
                    <Button href={briefHref(b.brief.id)} size="small" variant={asked ? 'primary' : 'secondary'}>
                      {asked ? `Answer ${asked}` : 'Open'}
                    </Button>
                  );
                },
              },
            ]}
          />
        </>
      )}

      {tab === 'creators' && (
        <DataTable<PersonView & { id: string }>
          caption="Creators in this campaign"
          rows={people.map((p) => ({ ...p, id: p.creator.id }))}
          empty={<p className={styles.empty}>No creators yet. Add them from Briefs.</p>}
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
                    {l.title}: {l.state === 'accepted' ? workSum(l.work) : l.state === 'countered' ? 'asked for a different fee' : 'offer sent'}
                  </span>
                )),
            },
            { header: 'Agreement', cell: (p) => (p.dropped ? <StatusPill status="rejected" label="Dropped" /> : p.agreement?.signed_at ? <StatusPill status="approved" label="Signed" /> : p.total ? <StatusPill status="pending" label="Not signed" /> : 'None') },
            { header: 'Deliverables', cell: (p) => (p.dropped ? 'None' : p.videos ? `${p.approved} of ${p.videos} approved` : 'None') },
            {
              header: 'Total',
              cell: (p) =>
                p.dropped ? <span className={styles.meta}>{p.dropped.amount ? `${inr(p.dropped.amount)} owed` : 'Nothing owed'}</span> : p.total ? <span className={styles.money}>{inr(p.total)}</span> : <span className={styles.meta}>Not agreed</span>,
            },
            ...(owner && (c.status === 'live' || c.status === 'paused')
              ? [
                  {
                    header: 'Action',
                    cell: (p: PersonView) =>
                      !p.dropped && p.total > 0 && !(p.invoice && ['sent', 'approved', 'paid'].includes(p.invoice.status)) ? (
                        <DropCreator campaignId={c.id} creatorId={p.creator.id} name={p.creator.name} total={inr(p.total)} />
                      ) : null,
                  },
                ]
              : []),
          ]}
        />
      )}

      {tab === 'videos' && <FinalVideos groups={await getFinalVideos({ campaignId: c.id })} showBrand={false} showCreator empty="Nothing approved yet." />}

      {tab === 'payments' && (
        <>
          <DataTable<PersonView & { id: string }>
            caption="Payments for this campaign"
            rows={people.filter((p) => p.total > 0 || (p.dropped && p.dropped.amount > 0)).map((p) => ({ ...p, id: p.creator.id }))}
            empty={<p className={styles.empty}>No payments yet.</p>}
            columns={[
              { header: 'Creator', cell: (p) => <span className={styles.name}>{p.creator.name}</span> },
              { header: 'For', cell: (p) => p.dropped ? <span className={styles.meta}>Dropped, settlement</span> : p.lines.filter((l) => l.state === 'accepted').map((l) => <span key={l.briefId} className={styles.meta}>{`${workText(l.work)}, ${l.title}`}</span>) },
              { header: 'Amount', cell: (p) => <span className={styles.money}>{inr(p.dropped ? p.dropped.amount : (p.invoice?.total ?? p.total))}</span> },
              {
                header: 'Status',
                cell: (p) =>
                  p.dropped ? (
                    p.dropped.paidOn ? <StatusPill status="approved" label={`Paid ${formatDate(p.dropped.paidOn)}`} /> : <StatusPill status="pending" tone="warning" label="To pay" />
                  ) : p.payment ? (
                    <StatusPill status="approved" label={`Paid ${formatDate(p.payment.paid_on)}`} />
                  ) : p.invoice?.status === 'sent' ? (
                    <StatusPill status="pending" tone="warning" label={`Invoice ${p.invoice.number} to check`} />
                  ) : p.invoice?.status === 'returned' ? (
                    <StatusPill status="rejected" label="Sent back" />
                  ) : p.approved < p.videos ? (
                    `${p.videos - p.approved} to approve`
                  ) : (
                    <StatusPill status="pending" tone="info" label="Waiting for invoice" />
                  ),
              },
              {
                header: '',
                cell: (p) =>
                  p.dropped ? (
                    p.dropped.paidOn ? null : <SettlementPanel campaignId={c.id} creatorId={p.creator.id} name={p.creator.name} amount={inr(p.dropped.amount)} />
                  ) : p.invoice?.status === 'sent' ? (
                    <PayPanel
                      invoiceId={p.invoice.id}
                      label="Check and pay"
                      title={`${inr(p.invoice.total)} to ${p.creator.name}`}
                      bankChangedRecently={payoutChanged.get(p.creator.id) ?? false}
                      checks={[
                        { ok: p.invoice.total === p.total + p.invoice.gst_amount, text: `Amount matches the agreed deals, ${inr(p.total)}` },
                        { ok: p.approved >= p.videos, text: 'All their work approved' },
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
                        <InvoiceDocument data={owner ? toInvoiceDocument(p.invoice, c.name, (v) => (v ? String(decryptPayoutValue(v)) : null)) : withoutPaymentDetails(toInvoiceDocument(p.invoice, c.name, () => null))} />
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
