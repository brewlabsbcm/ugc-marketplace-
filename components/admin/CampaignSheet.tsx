'use client';

import { useMemo, useState, useTransition, type ReactNode } from 'react';
import { useUrlState } from '@/lib/useUrlState';
import { AlertTriangle, Download, Plus, Search } from '@/components/ui/icons';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import CreatorPanel from './CreatorPanel';
import { scheduleFor } from '@/lib/creatorSchedule';
import { currentRow } from '@/lib/domain/schedule';
import type { CreatorExtras } from '@/lib/data/creatorExtras';
import SheetBulkBar from './SheetBulkBar';
import { markCreatorCompleted, updateShipping } from '@/app/actions/journey';
import { useRouter } from 'next/navigation';
import { slotOf, videoSummary, type ShortlistEntry, videoSlots } from '@/lib/journeyStage';
import { pieceNumbered } from '@/lib/pieces';
import {
  NEXT_LABEL,
  QUICK_STEPS,
  WHO_LABEL,
  overdueDays,
  payFor,
  productCost,
  stageOrder,
  trackerStage,
  type NextStep,
  type TrackerStage,
  type Who,
} from '@/lib/tracker';
import { formatFollowers } from '@/lib/sampleLinks';
import { cx, formatDate, formatINR } from '@/lib/utils';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

export interface SheetRow {
  entry: ShortlistEntry;
  stage: TrackerStage;
  overdue: number;
  videos: number;
  pay: number | null;
  cost: number | null;
}

type Filter = 'all' | Who;
const FILTERS: Filter[] = ['all', 'bcn', 'creator', 'brand', 'done', 'out'];

const VIDEO_STATUS: Record<string, string> = {
  pending_admin: 'In review',
  pending_brand: 'In review',
  approved: 'Approved',
  rejected: 'Changes asked',
};

/** A cell Excel won't run as a formula, quoted for CSV. */
function csvCell(value: string | number | null | undefined): string {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function download(filename: string, rows: (string | number | null)[][]) {
  const csv = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const fileSafe = (s: string) => s.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').toLowerCase();

/**
 * The campaign as one sheet, the way BCN's team already works in the
 * Creators Mastersheet: a row per creator with rate, videos, products, due
 * date and payment. The difference is the Stage column: it's worked out
 * from what has happened (lib/tracker.ts), says who the next move is with,
 * and the Next button does that move, so nobody keeps a status column up
 * to date by hand. Clicking a row opens everything about that creator.
 */
export default function CampaignSheet({
  briefId,
  brandId,
  briefTitle,
  brandName,
  productNeeded,
  productReturn = false,
  briefPay,
  shortlist,
  canSeePayments,
  campaignHref,
  extras = {},
  plan,
}: {
  /** Per creator: extra days, product problems, ad rights, brand comments. */
  extras?: Record<string, CreatorExtras>;
  /** The campaign and brief facts the side panel needs. */
  plan: { campaignId: string; finalDelivery: string | null; paused: boolean; open: boolean; scriptNeedsBrand: boolean; canDrop: boolean; canPay: boolean; canRun: boolean };
  briefId: string;
  brandId: string;
  briefTitle: string;
  brandName: string;
  productNeeded: boolean;
  /** The product goes back after the shoot (briefs.product_return). */
  productReturn?: boolean;
  /** The brief's creator pay, what every creator on it is paid. */
  briefPay: number | null;
  shortlist: ShortlistEntry[];
  /** Owners: invoice links. The internal team sees only that one came in. */
  canSeePayments: boolean;
  /** The campaign page, where creators are chosen and offers are sent. */
  campaignHref: string;
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  // Filter, search and the open creator live in the address: refresh or
  // Back keeps them.
  const [view, setView] = useUrlState({ show: 'all', find: '', creator: '' });
  const filter = view.show as Filter;
  const setFilter = (next: Filter) => setView({ show: next });
  const query = view.find;
  const setQuery = (next: string) => setView({ find: next });
  const openId = view.creator || null;
  const setOpenId = (id: string | null) => setView({ creator: id ?? '' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);


  const rows: SheetRow[] = useMemo(
    () =>
      shortlist
        .filter((entry) => entry.decision !== 'pending')
        .map((entry) => ({
          entry,
          stage: trackerStage(entry, productNeeded),
          overdue: overdueDays(entry),
          videos: videoSlots(entry.deliverables),
          pay: payFor(entry, briefPay),
          cost: productCost(entry.tracking),
        }))
        .sort((a, b) => stageOrder(a.stage.key) - stageOrder(b.stage.key) || a.entry.fullName.localeCompare(b.entry.fullName)),
    [shortlist, productNeeded, briefPay]
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, bcn: 0, creator: 0, brand: 0, done: 0, out: 0 };
    for (const r of rows) {
      c[r.stage.who] += 1;
      if (r.stage.who !== 'out') c.all += 1;
    }
    return c;
  }, [rows]);

  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (filter === 'all' ? r.stage.who !== 'out' : r.stage.who === filter) &&
      (!q || r.entry.fullName.toLowerCase().includes(q) || (r.entry.instagramHandle ?? '').toLowerCase().includes(q))
  );
  const open = rows.find((r) => r.entry.creatorId === openId) ?? null;
  const chosen = rows.filter((r) => selected.has(r.entry.creatorId));
  const allShownSelected = shown.length > 0 && shown.every((r) => selected.has(r.entry.creatorId));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = (action: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const result = await toast.action(() => action());
      if (!result) return;
      setNotice(result);
    });

  /** The quick steps run from the row; the rest open the creator's panel
   *  at the step that needs a link, a file or a review. */
  const doNext = (row: SheetRow, step: NextStep) => {
    const { entry } = row;
    const name = entry.fullName;
    // Paying happens on the invoice, on the campaign's Payments tab.
    if (step === 'pay') {
      router.push(`${campaignHref}?tab=payments`);
      return;
    }
    if (!QUICK_STEPS.has(step)) {
      setOpenId(entry.creatorId);
      return;
    }
    if (step === 'delivered') {
      confirm(
        {
          title: `Mark ${name}'s product as delivered?`,
          message: "Their due date is set from today plus their turnaround.",
          confirmLabel: 'Mark delivered',
        },
        () => run(() => updateShipping(briefId, entry.creatorId, brandId, 'delivered', entry.journey.shippingTracking ?? ''))
      );
    } else if (step === 'complete') {
      confirm(
        {
          title: `Mark ${name} as done?`,
          message: 'They are emailed that their work is complete.',
          confirmLabel: 'Mark done and email them',
        },
        () => run(() => markCreatorCompleted(briefId, entry.creatorId, brandId))
      );
    }
  };

  const exportSheet = (list: SheetRow[]) =>
    download(`${fileSafe(`${brandName}-${briefTitle}`)}.csv`, [
      [
        'Name',
        'Instagram',
        'Followers',
        'Stage',
        'Waiting on',
        'Videos',
        'Pay',
        'Products',
        'Sizes',
        'Product cost',
        'Shipping',
        'Tracking',
        'Video due',
        'Script',
        'Links',
        'Status',
        'Paid on',
        ...(canSeePayments ? ['Invoice'] : []),
        'Note',
      ],
      ...list.map(({ entry: e, stage, videos, pay, cost }) => [
        e.fullName,
        e.instagramHandle ? `@${e.instagramHandle}` : '',
        e.instagramFollowers,
        stage.label,
        WHO_LABEL[stage.who],
        videos,
        pay,
        (e.tracking?.products ?? []).map((p) => `${p.name}${p.mrp != null ? ` (${p.mrp})` : ''}`).join('; '),
        (e.tracking?.products ?? []).map((p) => p.size).filter(Boolean).join('; '),
        cost,
        e.journey.shippingStatus.replace('_', ' '),
        e.journey.shippingTracking,
        e.journey.videoDueDate,
        e.deliverables.scripts.map((d) => d.content).join(' | '),
        e.deliverables.videos.map((v) => `${pieceNumbered(slotOf(v))}: ${v.content}`).join(' | '),
        e.deliverables.videos.map((v) => `${pieceNumbered(slotOf(v))}: ${VIDEO_STATUS[v.status]}`).join(' | '),
        e.journey.paymentCompletedAt?.slice(0, 10) ?? '',
        ...(canSeePayments ? [e.tracking?.invoiceLink ?? ''] : []),
        e.tracking?.note ?? '',
      ]),
    ]);

  /** The sheet's "For Ad Ops" tab: every approved video, one row each. */
  const approved = rows.flatMap(({ entry: e }) =>
    e.deliverables.videos.filter((v) => v.status === 'approved').map((v) => ({ e, v }))
  );
  const exportAdOps = () =>
    download(`${fileSafe(`${brandName}-${briefTitle}`)}-ad-ops.csv`, [
      ['Name', 'Instagram', 'Deliverable', 'Link', 'Approved on', 'Products', 'Product MRP'],
      ...approved.map(({ e, v }) => [
        e.fullName,
        e.instagramHandle ? `@${e.instagramHandle}` : '',
        pieceNumbered(slotOf(v)),
        v.content,
        (v.brand_decided_at ?? v.admin_decided_at)?.slice(0, 10) ?? '',
        (e.tracking?.products ?? []).map((p) => p.name).join('; '),
        (e.tracking?.products ?? []).map((p) => p.mrp ?? '').join('; '),
      ]),
    ]);
  const approvedVideos = approved.length;

  return (
    <div>
      {confirmDialog}
      {rows.length > 0 && <h2 className={styles.sheetHeading}>Working</h2>}

      {rows.length > 0 && (
      <>
      <div className={styles.sheetToolbar}>
        <nav className={styles.filterTabs} aria-label="Show creators">
          {FILTERS.filter((f) => f !== 'out' || counts.out > 0).map((f) => (
            <button
              key={f}
              type="button"
              className={cx(styles.filterTab, filter === f && styles.filterTabActive)}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All' : WHO_LABEL[f]}
              <span className={cx(styles.filterCount, f === 'bcn' && counts.bcn > 0 && styles.filterCountHot)}>{counts[f]}</span>
            </button>
          ))}
        </nav>
        <span className={styles.sheetTools}>
          <label className={styles.sheetSearch}>
            <Search size={14} aria-hidden="true" />
            <input
              placeholder="Find a creator"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Find a creator on this campaign"
            />
          </label>
          <Button variant="ghost" size="small" onClick={() => exportSheet(rows)}>
            <Download size={14} aria-hidden="true" /> Download as Excel/CSV
          </Button>
          {approvedVideos > 0 && (
            <Button variant="ghost" size="small" onClick={exportAdOps}>
              <Download size={14} aria-hidden="true" /> Download Ad Ops list ({approvedVideos} videos)
            </Button>
          )}
        </span>
      </div>

      {chosen.length > 0 && (
        <SheetBulkBar
          briefId={briefId}
          brandId={brandId}
          chosen={chosen}
          onClear={() => setSelected(new Set())}
          onExport={() => exportSheet(chosen)}
          onDone={(result) => {
            setNotice(result);
            if (result.ok) setSelected(new Set());
          }}
        />
      )}
      {notice && <p className={notice.ok ? styles.authNoteOk : styles.queueError}>{notice.message}</p>}

      <div className={styles.sheetWrap}>
        <table className={styles.sheet}>
          <thead>
            <tr>
              <th className={styles.sheetCheck}>
                <input
                  type="checkbox"
                  checked={allShownSelected}
                  onChange={() =>
                    setSelected(allShownSelected ? new Set() : new Set(shown.map((r) => r.entry.creatorId)))
                  }
                  aria-label="Select every creator shown"
                />
              </th>
              <th>Creator</th>
              <th>Stage</th>
              <th>Next</th>
              <th>Videos</th>
              <th>Pay</th>
              {productNeeded && <th>Product</th>}
              <th>Due</th>
              <th>Paid</th>
              <th>
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const { entry: e, stage } = row;
              const products = e.tracking?.products ?? [];
              const sizes = products.map((p) => p.size).filter(Boolean);
              return (
                <tr
                  key={e.creatorId}
                  className={cx(styles.sheetRow, selected.has(e.creatorId) && styles.sheetRowSelected)}
                  data-who={stage.who}
                >
                  <td className={styles.sheetCheck}>
                    <input
                      type="checkbox"
                      checked={selected.has(e.creatorId)}
                      onChange={() => toggle(e.creatorId)}
                      aria-label={`Select ${e.fullName}`}
                    />
                  </td>
                  <td>
                    <button type="button" className={`${styles.name} ${styles.rowToggle}`} onClick={() => setOpenId(e.creatorId)}>
                      {e.fullName}
                    </button>
                    <span className={styles.sheetSub}>
                      {e.instagramHandle ? `@${e.instagramHandle}` : 'No Instagram'}
                      {e.instagramFollowers != null && ` · ${formatFollowers(e.instagramFollowers)}`}
                    </span>
                  </td>
                  <td>
                    <span className={styles.stageCell}>
                      <span className={styles.whoDot} data-who={stage.who} aria-hidden="true" />
                      <span>
                        {stage.label}
                        <span className={styles.sheetSub}>{WHO_LABEL[stage.who]}</span>
                      </span>
                    </span>
                    {stage.warnings.length > 0 && (
                      <span className={styles.warnTag} title={stage.warnings.join(' · ')}>
                        <AlertTriangle size={12} aria-hidden="true" /> {stage.warnings[0]}
                      </span>
                    )}
                  </td>
                  <td>
                    {stage.next ? (
                      <Button
                        variant={stage.who === 'bcn' ? 'primary' : 'ghost'}
                        size="small"
                        disabled={isPending}
                        onClick={() => doNext(row, stage.next!)}
                      >
                        {NEXT_LABEL[stage.next]}
                      </Button>
                    ) : (
                      <span className={styles.muted}>Waiting</span>
                    )}
                  </td>
                  <td>
                    {(() => {
                      const v = videoSummary(e.deliverables);
                      // Marked done: every video is in, even when they came
                      // as one folder (the Mastersheet's campaigns).
                      if (e.journey.completedAt) {
                        return (
                          <>
                            All in
                            <span className={styles.sheetSub}>{v.submitted === 1 ? '1 link' : `${v.submitted} links`}</span>
                          </>
                        );
                      }
                      return (
                        <>
                          {v.approved}/{v.expected} approved
                          {v.submitted > 0 && (
                            <span className={styles.sheetSub}>
                              {[v.inReview && `${v.inReview} in review`, v.rejected && `${v.rejected} being changed`]
                                .filter(Boolean)
                                .join(' · ') || (v.allApproved ? 'All in' : `${v.expected - v.submitted} to send`)}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </td>
                  <td>
                    {row.pay !== null ? formatINR(row.pay) : <span className={styles.muted}>Not set</span>}
                  </td>
                  {productNeeded && (
                    <td>
                      {products.length > 0 ? (
                        <>
                          {products.length} item{products.length === 1 ? '' : 's'}
                          {row.cost !== null && ` · ${formatINR(row.cost)}`}
                          <span className={styles.sheetSub}>
                            {e.journey.shippingStatus === 'not_shipped'
                              ? 'Not shipped'
                              : e.journey.shippingStatus === 'shipped'
                                ? 'On the way'
                                : productReturn
                                  ? e.tracking?.productReturnedAt
                                    ? 'Returned'
                                    : 'Delivered, to return'
                                  : 'Delivered'}
                            {sizes.length > 0 && ` · ${sizes.join(', ')}`}
                          </span>
                        </>
                      ) : (
                        <span className={styles.muted}>
                          {e.journey.shippingStatus === 'not_shipped'
                            ? 'Not added'
                            : e.journey.shippingStatus === 'shipped'
                              ? 'On the way'
                              : productReturn
                                ? e.tracking?.productReturnedAt
                                  ? 'Returned'
                                  : 'Delivered, to return'
                                : 'Delivered'}
                        </span>
                      )}
                    </td>
                  )}
                  <td>
                    {(() => {
                      // The step they are on, with its date: red on the day and after.
                      const step = e.journey.completedAt ? null : currentRow(scheduleFor(e, { finalDelivery: plan.finalDelivery, extraDays: extras[e.creatorId]?.extraDays ?? 0, paused: plan.paused, needsProduct: productNeeded }));
                      if (!step) return <span className={styles.muted}>None</span>;
                      return (
                        <>
                          {step.state === 'late' ? <span className={styles.overdueBadge}>{formatDate(step.due)}</span> : formatDate(step.due)}
                          <span className={styles.sheetSub}>{step.state === 'frozen' ? 'On hold' : step.state === 'late' ? `${step.label} late` : step.state === 'reminder' ? `${step.label} due tomorrow` : step.label}</span>
                        </>
                      );
                    })()}
                  </td>
                  <td>
                    {e.journey.paymentCompletedAt ? (
                      <span style={{ color: 'var(--status-success)' }}>{formatDate(e.journey.paymentCompletedAt)}</span>
                    ) : e.tracking?.invoiceReceivedAt ? (
                      <span className={styles.muted}>Invoice in</span>
                    ) : (
                      <span className={styles.muted}>None</span>
                    )}
                  </td>
                  <td>
                    <Button variant="ghost" size="small" onClick={() => setOpenId(e.creatorId)}>
                      Open
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className={styles.sheetEmpty}>Nobody here right now.</p>}
      </div>
      </>
      )}

      {open && (
        <CreatorPanel
          row={open}
          briefId={briefId}
          brandId={brandId}
          productNeeded={productNeeded}
          productReturn={productReturn}
          canSeePayments={canSeePayments}
          campaignHref={campaignHref}
          onClose={() => setOpenId(null)}
          situation={{ ...plan, extras: extras[open.entry.creatorId] ?? null }}
        />
      )}
    </div>
  );
}
