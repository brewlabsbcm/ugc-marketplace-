'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import OptionTile from '@/components/shared/OptionTile';
import { useConfirm } from '@/components/shared/useConfirm';
import { fillBrief } from '@/app/actions/campaign';
import { matchCreatorList } from '@/app/actions/tracker';
import { toast } from '@/lib/toast';
import { parseRupees } from '@/lib/schemas/campaign';
import { briefWork, workText, workTotal, type PaidWork } from '@/lib/pieces';
import type { BriefView, RosterCreator } from '@/lib/data/campaigns';
import SlotBar from './SlotBar';
import { CreatorName } from './OfferOne';
import ExtraLines from './ExtraLines';
import { offerDefaults } from '@/lib/offerDefaults';
import styles from './campaigns.module.css';

const PER_PAGE = 10;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Videos, statics and a fee for each kind, as typed. */
interface Line {
  videos: string;
  fee: string;
  statics: string;
  staticFee: string;
  months: string;
  adFee: string;
  posting: string;
}

/** A whole number in a small box: anything else is not a number, never "cleaned" into one. */
const whole = (v: string) => (/^\d{1,2}$/.test(v.trim()) ? Number(v.trim()) : v.trim() === '' ? 0 : Number.NaN);
const amount = (v: string) => parseRupees(v) ?? (v.trim() ? Number.NaN : 0);
const lineWork = (l: Line) => ({ videos: whole(l.videos), statics: whole(l.statics), feePerVideo: amount(l.fee), feePerStatic: amount(l.staticFee), adRightsMonths: (l.months ? Number(l.months) : null) as 1 | 3 | 6 | 12 | null, adRightsFee: amount(l.adFee), postingFee: amount(l.posting) }) satisfies PaidWork;

/** What is wrong with an offer line, or null when it can be sent. */
function lineProblem(l: Line): string | null {
  const w = lineWork(l);
  if (Number.isNaN(w.videos) || Number.isNaN(w.statics) || w.videos > 20 || w.statics > 20) return 'Use a number up to 20';
  if (w.videos + w.statics === 0) return 'Add a video or a static';
  if (Number.isNaN(w.feePerVideo) || Number.isNaN(w.feePerStatic)) return 'The fee must be a number';
  if (w.videos && w.feePerVideo < 1) return 'Set a fee per video';
  if (w.statics && w.feePerStatic < 1) return 'Set a fee per static';
  if (Number.isNaN(w.adRightsFee) || Number.isNaN(w.postingFee)) return 'The fee must be a number';
  if (w.adRightsMonths && !w.adRightsFee) return 'Set the ad rights fee';
  return null;
}

/**
 * The second step of a brief: fill its slots. Offer some to creators you
 * choose, open the rest to apply, in one go. Any number can apply, but only
 * as many offers as there are slots. Leaving early loses nothing: the
 * campaign shows Continue until this step is done.
 */
export default function AddCreators({
  view,
  roster,
  unavailable,
  preselect,
  budgetLeft,
  briefHref,
  editHref,
  campaignHref,
}: {
  view: BriefView;
  roster: RosterCreator[];
  /** Creators who can't be offered work on this campaign, and why. */
  unavailable: Record<string, string>;
  /** From an applicant's or creator's Send offer. */
  preselect: string | null;
  /** What is left of the campaign's budget, when it has one. */
  budgetLeft: number | null;
  briefHref: string;
  editHref: string;
  campaignHref: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const each = briefWork(view.brief);
  const reviewBy = useMemo(() => new Map(view.reviews.map((r) => [r.creator.id, r])), [view]);
  const applicantBy = useMemo(() => new Map(view.applicants.map((a) => [a.creator.id, a])), [view]);
  const onBrief = useMemo(() => new Set(view.deals.filter((d) => ['offered', 'countered', 'accepted'].includes(d.state)).map((d) => d.creator.id)), [view]);
  // A profile the brand is looking at already holds a slot, so offering them takes no other.
  const holds = useMemo(() => new Set(view.reviews.filter((r) => r.status !== 'changes_requested' && !view.deals.some((d) => d.creator.id === r.creator.id)).map((r) => r.creator.id)), [view]);

  // Starts from the brief's money lines, or from what an applicant asked for.
  const fresh = (id: string): Line => {
    const d = offerDefaults({ total: applicantBy.get(id)?.suggestedFee ?? (view.money ? null : view.budget), work: each, money: view.money });
    const str = (n: number) => (n ? String(n) : '');
    return {
      videos: each.videos ? String(each.videos) : '',
      fee: str(d.feePerVideo),
      statics: each.statics ? String(each.statics) : '',
      staticFee: str(d.feePerStatic),
      months: d.adRightsMonths ? String(d.adRightsMonths) : '',
      adFee: str(d.adRightsFee),
      posting: str(d.postingFee),
    };
  };

  // When the brand approves creators on this brief, asking comes first.
  const mustAsk = Boolean(view.plan?.approve_creators);
  const [mode, setMode] = useState<'offer' | 'ask'>(mustAsk && !view.reviews.some((r) => r.status === 'approved') ? 'ask' : 'offer');
  const [note, setNote] = useState('');
  const why = (c: RosterCreator): string | null => {
    if (unavailable[c.id]) return unavailable[c.id];
    if (onBrief.has(c.id)) return 'Already on this brief';
    if (mode === 'offer' && !c.hasLogin) return 'Not invited yet';
    const r = reviewBy.get(c.id);
    if (!r) return mode === 'offer' && mustAsk ? 'Ask the brand first' : null;
    if (mode === 'offer') return r.status === 'pending' ? 'With the brand' : r.status === 'changes_requested' ? 'The brand declined' : null;
    return r.status === 'pending' ? 'With the brand' : r.status === 'approved' ? 'The brand approved' : null;
  };
  const [picked, setPicked] = useState<Record<string, Line>>(() => (preselect && roster.some((c) => c.id === preselect) && !onBrief.has(preselect) && !unavailable[preselect] ? { [preselect]: fresh(preselect) } : {}));
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [paste, setPaste] = useState('');
  const [pasteNote, setPasteNote] = useState('');
  const [restOpen, setRestOpen] = useState(view.brief.open_for_applications || view.unfinished);
  // With money lines saved, the budget creators see is their total: it is not asked for again.
  const lineTotal = view.money ? view.money.videos * view.money.content_fee_per_video + view.money.ad_rights_fee + view.money.posting_fee : null;
  const [budget, setBudget] = useState(lineTotal ? String(lineTotal) : view.budget ? String(view.budget) : '');
  const [negotiable, setNegotiable] = useState(view.negotiable);

  const byId = new Map(roster.map((c) => [c.id, c]));
  const active = Object.entries(picked).filter(([id]) => byId.has(id) && !why(byId.get(id)!));
  const newSlots = active.filter(([id]) => !holds.has(id)).length;
  const left = view.slots.free === null ? null : view.slots.free - newSlots;
  const noRoom = left !== null && left <= 0;

  const match = (c: RosterCreator) => !q || `${c.name} ${c.instagram ?? ''} ${c.city ?? ''} ${c.category ?? ''}`.toLowerCase().includes(q.toLowerCase());
  // Chosen first, then applicants and brand-approved, then everyone.
  const rank = (c: RosterCreator) => (picked[c.id] ? 0 : why(c) ? 5 : applicantBy.has(c.id) ? 1 : reviewBy.get(c.id)?.status === 'approved' ? 2 : view.shortlisted.some((s) => s.id === c.id) ? 3 : 4);
  const list = roster.filter((c) => picked[c.id] || (match(c) && !onBrief.has(c.id))).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = list.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = { ...cur };
      if (next[id]) delete next[id];
      else next[id] = fresh(id);
      return next;
    });
  const setField = (id: string, k: keyof Line, value: string) => setPicked((cur) => ({ ...cur, [id]: { ...cur[id], [k]: value } }));

  /** A column pasted from a sheet: pick everyone who matches an approved creator, while there is room. */
  const findPasted = () =>
    startTransition(async () => {
      const result = await toast.action(() => matchCreatorList(view.brief.id, paste));
      if (!result?.ok) return;
      const add: Record<string, Line> = {};
      const skipped: string[] = [];
      let room = left ?? Number.POSITIVE_INFINITY;
      for (const m of result.matches) {
        const c = m.creatorId ? byId.get(m.creatorId) : undefined;
        if (!c) skipped.push(`${m.line} (not found)`);
        else if (picked[c.id]) continue;
        else if (why(c)) skipped.push(`${c.name} (${why(c)!.toLowerCase()})`);
        else if (room <= 0) skipped.push(`${c.name} (no slot left)`);
        else {
          add[c.id] = fresh(c.id);
          if (!holds.has(c.id)) room -= 1;
        }
      }
      setPicked((cur) => ({ ...cur, ...add }));
      setPasteNote([`Added ${Object.keys(add).length}.`, skipped.length ? `Not added: ${skipped.join(', ')}.` : ''].filter(Boolean).join(' '));
      setPaste('');
    });

  const opens = restOpen && !noRoom;
  const total = mode === 'offer' ? active.reduce((s, [, l]) => s + (workTotal(lineWork(l)) || 0), 0) : 0;
  const over = budgetLeft !== null && total > budgetLeft;
  const problem =
    left !== null && left < 0
      ? `${-left} too many for the slots`
      : mode === 'offer' && active.some(([, l]) => lineProblem(l))
        ? 'Finish the offers'
        : opens && !parseRupees(budget)
          ? 'Set the budget per creator'
          : !active.length && noRoom
            ? 'No slots left'
            : !active.length && !opens && !view.brief.open_for_applications
              ? 'Add a creator or open the slots'
              : null;
  const label =
    [
      active.length ? (mode === 'ask' ? `Ask the brand about ${active.length}` : `Send ${active.length} offer${active.length === 1 ? '' : 's'}`) : null,
      opens ? (view.brief.open_for_applications ? null : left === null ? 'open to apply' : `open ${left} slot${left === 1 ? '' : 's'}`) : view.brief.open_for_applications && !noRoom ? 'close applications' : null,
    ]
      .filter(Boolean)
      .join(' and ')
      .replace(/^./, (c) => c.toUpperCase()) || 'Save';

  const submit = () =>
    startTransition(async () => {
      const result = await toast.action(() =>
        fillBrief({
          briefId: view.brief.id,
          offers: mode === 'offer' ? active.map(([creatorId, l]) => ({ creatorId, ...lineWork(l) })) : [],
          askIds: mode === 'ask' ? active.map(([id]) => id) : [],
          note: note.trim() || undefined,
          rest: opens ? { kind: 'open', budget, negotiable } : noRoom ? { kind: 'keep' } : { kind: 'close' },
        })
      );
      if (result?.ok) {
        router.push(briefHref);
        router.refresh();
      }
    });
  const ask = () =>
    confirm(
      {
        title: `${label}?`,
        message: [
          active.length ? (mode === 'ask' ? 'The brand is emailed and approves or declines each profile.' : 'Each creator is emailed and has 48 hours to answer.') : null,
          opens && !view.brief.open_for_applications ? 'Approved creators can see the brief in Find work.' : null,
          over ? `This is ${inr(total - budgetLeft!)} over the campaign budget.` : null,
        ]
          .filter(Boolean)
          .join(' '),
        confirmLabel: label,
      },
      submit
    );

  return (
    <div className={styles.fillStack}>
      <section>
        <div className={styles.slotsHead}>
          <h2 className={styles.briefTitle}>{view.slots.needed ? `${view.slots.needed} slot${view.slots.needed === 1 ? '' : 's'}` : 'Creators'}</h2>
          {left !== null && <span className={styles.meta}>{Math.max(0, left)} left</span>}
        </div>
        <SlotBar view={view} adding={active.filter(([id]) => !holds.has(id)).map(([id]) => byId.get(id)!.name)} restOpen={restOpen} />
      </section>

      <section className={styles.brief}>
        <div className={styles.briefHead}>
          <h2 className={styles.briefTitle}>Choose creators</h2>
          <div className={styles.modeRow} role="radiogroup" aria-label="How to go ahead">
            <OptionTile option={{ value: 'offer', label: 'Send offers' }} selected={mode === 'offer'} multiple={false} onToggle={() => setMode('offer')} />
            <OptionTile option={{ value: 'ask', label: 'Ask the brand first' }} selected={mode === 'ask'} multiple={false} onToggle={() => setMode('ask')} />
          </div>
        </div>
        <div className={styles.pickTools}>
          <input
            className={styles.input}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Name, @handle, city or category"
            aria-label="Search creators"
          />
          <details className={styles.pasteBox}>
            <summary>Paste a list</summary>
            <textarea className={styles.textarea} rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'@creatorhandle\nhttps://www.instagram.com/another/\nFull Name'} aria-label="Creators, one per line" />
            <Button variant="secondary" size="small" disabled={isPending || !paste.trim()} onClick={findPasted}>
              Add them
            </Button>
          </details>
          {pasteNote && <p className={styles.meta}>{pasteNote}</p>}
        </div>
        {mustAsk && <p className={styles.meta}>This brand approves creators before they are offered the work.</p>}
        {mode === 'ask' && active.length > 0 && (
          <label className={styles.pickTools}>
            <span className={styles.label}>Note for the brand (optional)</span>
            <textarea className={styles.textarea} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
        <ul className={styles.pickList}>
          {rows.map((c) => {
            const line = picked[c.id];
            const blocked = why(c);
            const applied = applicantBy.get(c.id);
            return (
              <li key={c.id} className={styles.pickItem}>
                <div>
                  <CreatorName creator={c} message={applied ? [applied.feeReason, applied.message].filter(Boolean).join(' · ') || null : undefined} />
                  {c.rateBand && <span className={styles.meta}>Usually {c.rateBand}</span>}
                  {applied && <span className={styles.meta}>Applied{applied.suggestedFee != null ? `, asks ${inr(applied.suggestedFee)}` : ''}</span>}
                  {!blocked && reviewBy.get(c.id)?.status === 'approved' && <span className={styles.meta}>Approved by the brand</span>}
                </div>
                {blocked ? (
                  <span className={styles.meta}>{blocked}</span>
                ) : (
                  <Button size="small" variant={line ? 'ghost' : 'secondary'} disabled={!line && noRoom && !holds.has(c.id)} onClick={() => toggle(c.id)}>
                    {line ? 'Remove' : noRoom && !holds.has(c.id) ? 'No slots left' : 'Add'}
                  </Button>
                )}
                {line && !blocked && mode === 'offer' && (
                  <div className={styles.offerLine}>
                    <label>
                      <span className={styles.label}>Videos</span>
                      <input className={styles.input} inputMode="numeric" value={line.videos} onChange={(e) => setField(c.id, 'videos', e.target.value)} placeholder="0" />
                    </label>
                    <label>
                      <span className={styles.label}>Fee per video (₹)</span>
                      <input className={styles.input} inputMode="numeric" value={line.fee} onChange={(e) => setField(c.id, 'fee', e.target.value)} />
                    </label>
                    <label>
                      <span className={styles.label}>Statics</span>
                      <input className={styles.input} inputMode="numeric" value={line.statics} onChange={(e) => setField(c.id, 'statics', e.target.value)} placeholder="0" />
                    </label>
                    <label>
                      <span className={styles.label}>Fee per static (₹)</span>
                      <input className={styles.input} inputMode="numeric" value={line.staticFee} onChange={(e) => setField(c.id, 'staticFee', e.target.value)} />
                    </label>
                  </div>
                )}
                {line && !blocked && mode === 'offer' && (
                  <div className={styles.offerLine} style={{ display: 'grid' }}>
                    <ExtraLines id={`add-${c.id}`} value={line} onChange={(v) => setPicked((cur) => ({ ...cur, [c.id]: { ...cur[c.id], ...v } }))} />
                    <span className={lineProblem(line) ? styles.meta : styles.money}>
                      {lineProblem(line) ?? `${inr(workTotal(lineWork(line)))} in all`}
                      {view.maximum != null && !lineProblem(line) && workTotal(lineWork(line)) > view.maximum ? <span className={styles.error}> · above your maximum of {inr(view.maximum)}</span> : null}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
          {rows.length === 0 && (
            <li className={styles.empty}>
              {roster.length === 0 ? 'No approved creators yet. They apply on the website and you approve them under Creators. You can open the slots below meanwhile.' : q ? 'No creators match.' : 'Everyone approved is already on this brief.'}
            </li>
          )}
        </ul>
        {pages > 1 && (
          <div className={styles.pickPager}>
            <span className={styles.meta}>
              {(current - 1) * PER_PAGE + 1} to {Math.min(list.length, current * PER_PAGE)} of {list.length}
            </span>
            <span className={styles.briefActions}>
              <Button size="small" variant="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>
                Previous
              </Button>
              <Button size="small" variant="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>
                Next
              </Button>
            </span>
          </div>
        )}
      </section>

      {!noRoom && (
        <section className={styles.fillStack}>
          <h2 className={styles.briefTitle}>{left === null ? 'Applications' : left === 1 ? 'The other slot' : `The other ${left} slots`}</h2>
          <div className={styles.choices}>
            <label className={styles.choice}>
              <input type="radio" name="rest" checked={restOpen} onChange={() => setRestOpen(true)} />
              <div>
                <b>Open to apply</b>
                {left !== null && <span>Any number can apply. {left} can be accepted.</span>}
              </div>
            </label>
            <label className={styles.choice}>
              <input type="radio" name="rest" checked={!restOpen} onChange={() => setRestOpen(false)} />
              <div>
                <b>Leave empty for now</b>
              </div>
            </label>
          </div>
          {restOpen && (
            <div className={styles.fieldRow}>
              {lineTotal ? (
                <div>
                  <span className={styles.label}>Creators see</span>
                  <p className={styles.money}>{inr(lineTotal)}</p>
                  <span className={styles.meta}>From Money and dates, for {workText(each)}.</span>
                </div>
              ) : (
                <label>
                  <span className={styles.label}>Budget per creator (₹)</span>
                  <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 8,000" />
                  <span className={styles.meta}>{budget.trim() && !parseRupees(budget) ? 'Use a number, like 8,000.' : `For ${workText(each)}. Creators see this.`}</span>
                </label>
              )}
              <label>
                <span className={styles.label}>Price</span>
                <select className={`${styles.select} ${styles.full}`} value={negotiable ? 'y' : 'n'} onChange={(e) => setNegotiable(e.target.value === 'y')}>
                  <option value="y">Negotiable</option>
                  <option value="n">Fixed</option>
                </select>
              </label>
            </div>
          )}
        </section>
      )}

      <div className={styles.fillBar}>
        <span className={over ? styles.error : styles.meta}>
          {problem ?? (total ? `${inr(total)} in offers${budgetLeft !== null ? (over ? `, ${inr(total - budgetLeft)} over budget` : `, ${inr(budgetLeft - total)} of the budget left`) : ''}` : '')}
        </span>
        <span className={styles.briefActions}>
          <Button variant="ghost" size="small" href={campaignHref}>
            Finish later
          </Button>
          <Button variant="secondary" size="small" href={editHref}>
            Back to brief
          </Button>
          <Button size="small" disabled={isPending || Boolean(problem)} onClick={ask}>
            {isPending ? 'Saving' : label}
          </Button>
        </span>
      </div>
      {confirmDialog}
    </div>
  );
}
