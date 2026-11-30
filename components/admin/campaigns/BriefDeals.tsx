'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import SidePanel from '@/components/shared/SidePanel';
import OptionTile from '@/components/shared/OptionTile';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { sendOffers, answerCounter, askBrandToApprove, setAgreedFee, openBriefToApply, closeBriefToApply, declineApplication } from '@/app/actions/campaign';
import { removeFromShortlist } from '@/app/actions/brief';
import { matchCreatorList } from '@/app/actions/tracker';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';
import { parseRupees } from '@/lib/schemas/campaign';
import { briefWork, offerWork, workSum, workText, workTotal, type PaidWork } from '@/lib/pieces';
import type { Applicant, BrandReview, BriefView, CreatorCard, DealView } from '@/lib/data/campaigns';
import styles from './campaigns.module.css';

type Roster = (CreatorCard & { rateBand: string | null; category: string | null })[];
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const kfmt = (n: number | null) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 100) / 10}K` : String(n));

const STATE: Record<string, { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; label: string }> = {
  offered: { tone: 'info', label: 'Offer sent' },
  countered: { tone: 'warning', label: 'Asked for a different fee' },
  accepted: { tone: 'success', label: 'Agreed' },
  declined: { tone: 'danger', label: 'Declined' },
  withdrawn: { tone: 'neutral', label: 'Withdrawn' },
  expired: { tone: 'neutral', label: 'Offer expired' },
};

/** The total, with what makes it up underneath. */
function Deal({ work, dim }: { work: PaidWork; dim?: boolean }) {
  return (
    <>
      <span className={dim ? undefined : styles.money}>{inr(workTotal(work))}</span>
      <span className={styles.meta}>{workSum(work)}</span>
    </>
  );
}

/** Videos, statics and a fee for each kind, as typed. */
interface Line {
  videos: string;
  fee: string;
  statics: string;
  staticFee: string;
}

/** A whole number in a small box: anything else is not a number, never "cleaned" into one. */
const whole = (v: string) => (/^\d{1,2}$/.test(v.trim()) ? Number(v.trim()) : v.trim() === '' ? 0 : Number.NaN);
const lineWork = (l: Line): PaidWork => ({ videos: whole(l.videos), statics: whole(l.statics), feePerVideo: parseRupees(l.fee) ?? (l.fee.trim() ? Number.NaN : 0), feePerStatic: parseRupees(l.staticFee) ?? (l.staticFee.trim() ? Number.NaN : 0) });
/** What is wrong with an offer line, or null when it can be sent. */
function lineProblem(l: Line): string | null {
  const w = lineWork(l);
  if (Number.isNaN(w.videos) || Number.isNaN(w.statics) || w.videos > 20 || w.statics > 20) return 'Use a number up to 20';
  if (w.videos + w.statics === 0) return 'Add a video or a static';
  if (Number.isNaN(w.feePerVideo) || Number.isNaN(w.feePerStatic)) return 'The fee must be a number';
  if (w.videos && w.feePerVideo < 1) return 'Set a fee per video';
  if (w.statics && w.feePerStatic < 1) return 'Set a fee per static';
  return null;
}

/**
 * One brief inside a campaign, and everything BCN does to fill it. Two ways to
 * get creators, used together or alone: send offers to the ones BCN picks, and
 * open the brief to apply so creators come to it. Either way the creator ends
 * up with an offer (videos, statics and a fee for each) to accept; nothing is
 * committed before. The production work (script, product, videos) stays on the brief's own page,
 * linked from here.
 */
export default function BriefDeals({ view, roster, briefHref, campaignLive }: { view: BriefView; roster: Roster; briefHref: string; campaignLive: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);
  const [preselect, setPreselect] = useState<string | null>(null);
  const [answering, setAnswering] = useState<DealView | null>(null);
  const [fixingFee, setFixingFee] = useState<DealView | null>(null);
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);
  const [alsoDecline, setAlsoDecline] = useState(false);
  const b = view.brief;
  const needed = b.creators_needed;
  const countered = view.deals.filter((d) => d.state === 'countered').length;
  // A brief a brand asked for is BCN's to accept before anyone is chosen for it.
  const needsAccepting = b.review_status !== 'approved';
  const canAct = campaignLive && !needsAccepting;
  const offerTo = (id: string) => {
    setPreselect(id);
    setAdding(true);
  };

  const turnDown = (a: Applicant) =>
    startTransition(async () => {
      const result = await toast.action(() => declineApplication(a.applicationId));
      if (result?.ok) router.refresh();
    });
  const removeEarlier = (c: CreatorCard) =>
    startTransition(async () => {
      const result = await toast.action(() => removeFromShortlist(b.id, b.brand_id, c.id));
      if (result?.ok) router.refresh();
    });
  const closeApplications = () =>
    startTransition(async () => {
      const result = await toast.action(() => closeBriefToApply(b.id, alsoDecline));
      setClosing(false);
      if (result?.ok) router.refresh();
    });

  const nothingYet = view.deals.length === 0 && view.shortlisted.length === 0 && view.reviews.length === 0 && view.applicants.length === 0;

  return (
    <section className={styles.brief} id={`brief-${b.id}`}>
      <div className={styles.briefHead}>
        <div>
          <div className={styles.briefTitle}>{b.title}</div>
          <span className={styles.meta}>
            {[
              `${workText(briefWork(b))} per creator`,
              b.deadline ? `due ${formatDate(b.deadline)}` : 'no deadline',
              needed ? `${view.agreed} of ${needed} creators agreed` : view.agreed ? `${view.agreed} agreed` : null,
              view.committed ? `${inr(view.committed)} agreed` : null,
              countered ? `${countered} to answer` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <div className={styles.briefActions}>
          <Button href={`${briefHref}?tab=creators`} variant="secondary" size="small">
            Open brief
          </Button>
          {canAct && (
            <Button size="small" onClick={() => setAdding(true)}>
              Add creators
            </Button>
          )}
        </div>
      </div>

      {needsAccepting ? (
        <p className={styles.notice}>
          {b.review_status === 'declined' ? 'You declined this brief.' : 'This request is waiting for your review.'} <a href={briefHref}>{b.review_status === 'declined' ? 'Open it' : 'Review it'}</a>
        </p>
      ) : (
        <div className={styles.fill}>
          <div className={styles.fillText}>
            <span className={styles.fillLabel}>Applications</span>
            <span>
              {b.open_for_applications ? (
                <>
                  <b>Open</b> at {view.budget ? inr(view.budget) : 'no budget set'} per creator, {view.negotiable ? 'open to their price' : 'fixed'}
                </>
              ) : (
                <b>Closed</b>
              )}
            </span>
          </div>
          <div className={styles.briefActions}>
            {b.open_for_applications ? (
              <>
                <Button variant="secondary" size="small" disabled={!canAct} onClick={() => setOpening(true)}>
                  Change budget
                </Button>
                <Button variant="ghost" size="small" onClick={() => setClosing(true)}>
                  Close applications
                </Button>
              </>
            ) : (
              <Button variant="secondary" size="small" disabled={!canAct} onClick={() => setOpening(true)}>
                Open to apply
              </Button>
            )}
          </div>
        </div>
      )}

      {nothingYet ? (
        <p className={styles.empty}>No creators yet.</p>
      ) : (
        <table className={styles.deals}>
          <thead>
            <tr>
              <th>Creator</th>
              <th>Deal</th>
              <th>Where it is</th>
              <th className={styles.right} aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {view.deals.map((d) => (
              <tr key={d.creator.id} className={d.state === 'countered' ? styles.countered : undefined}>
                <td>
                  <span className={styles.name}>{d.creator.name}</span>
                  {d.creator.instagram && (
                    <span className={styles.meta}>
                      @{d.creator.instagram}
                      {d.creator.followers != null ? ` · ${kfmt(d.creator.followers)}` : ''}
                    </span>
                  )}
                </td>
                <td>
                  <Deal work={d.work} dim={d.state !== 'accepted'} />
                  {d.state === 'countered' && d.open && <span className={styles.meta}>Asks {inr(workTotal(offerWork(d.open)))}</span>}
                </td>
                <td>
                  <StatusPill status={d.state} tone={STATE[d.state].tone} label={d.state === 'accepted' ? `${d.approvedVideos} of ${d.pieces} approved` : STATE[d.state].label} />
                  {(d.state === 'offered' || d.state === 'countered') && d.deal.offer_expires_at && (
                    <span className={styles.meta}>
                      {d.state === 'offered' ? 'Waiting on them' : 'Waiting on BCN'} · until {formatDate(d.deal.offer_expires_at)}
                    </span>
                  )}
                </td>
                <td className={styles.right}>
                  {d.state === 'countered' && (
                    <Button size="small" onClick={() => setAnswering(d)}>
                      Respond
                    </Button>
                  )}
                  {d.state === 'offered' && (
                    <Button size="small" variant="ghost" onClick={() => setAnswering(d)}>
                      Offer
                    </Button>
                  )}
                  {d.state === 'accepted' && d.total === 0 && (
                    <Button size="small" onClick={() => setFixingFee(d)}>
                      Set fee
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {view.applicants.map((a) => (
              <tr key={a.applicationId}>
                <td>
                  <span className={styles.name}>{a.creator.name}</span>
                  {a.creator.instagram && (
                    <span className={styles.meta}>
                      @{a.creator.instagram}
                      {a.creator.followers != null ? ` · ${kfmt(a.creator.followers)}` : ''}
                    </span>
                  )}
                </td>
                <td>
                  {a.suggestedFee != null ? (
                    <>
                      <span className={styles.money}>Asks {inr(a.suggestedFee)}</span>
                      {a.feeReason && <span className={styles.meta}>“{a.feeReason}”</span>}
                    </>
                  ) : (
                    <span className={styles.meta}>{view.budget != null ? `Applied at ${inr(view.budget)}` : 'Applied'}{a.message ? `: “${a.message}”` : ''}</span>
                  )}
                </td>
                <td>
                  <StatusPill status="pending" tone="warning" label="Applied" />
                  <span className={styles.meta}>{formatDate(a.appliedAt)}</span>
                </td>
                <td className={styles.right}>
                  <span className={styles.briefActions}>
                    <Button size="small" variant="ghost" disabled={isPending} onClick={() => turnDown(a)}>
                      Turn down
                    </Button>
                    {canAct && (
                      <Button size="small" onClick={() => offerTo(a.creator.id)}>
                        Send offer
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {view.reviews.map((r) => (
              <ReviewRow key={r.creator.id} r={r} canOffer={canAct} onOffer={() => offerTo(r.creator.id)} />
            ))}
            {view.shortlisted.map((c) => (
              <tr key={c.id}>
                <td>
                  <span className={styles.name}>{c.name}</span>
                  {c.instagram && <span className={styles.meta}>@{c.instagram}</span>}
                </td>
                <td>
                  <span className={styles.meta}>No offer yet</span>
                </td>
                <td>
                  <StatusPill status="shortlisted" label="No offer yet" />
                </td>
                <td className={styles.right}>
                  <span className={styles.briefActions}>
                    <Button size="small" variant="ghost" disabled={isPending} onClick={() => removeEarlier(c)}>
                      Remove
                    </Button>
                    {canAct && (
                      <Button size="small" onClick={() => offerTo(c.id)}>
                        Send offer
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {adding && <OfferPanel view={view} roster={roster} preselect={preselect} onClose={() => { setAdding(false); setPreselect(null); }} />}
      {answering && <AnswerPanel view={view} deal={answering} onClose={() => setAnswering(null)} />}
      {fixingFee && <SetFeePanel view={view} deal={fixingFee} onClose={() => setFixingFee(null)} />}
      {opening && <OpenPanel view={view} onClose={() => setOpening(false)} />}
      <ConfirmDialog
        open={closing}
        title="Close applications?"
        message="The brief leaves Find work. Offers already sent are not affected."
        confirmLabel="Close applications"
        danger
        isPending={isPending}
        onConfirm={closeApplications}
        onCancel={() => setClosing(false)}
      >
        {view.applicants.length > 0 && (
          <label className={styles.inlineCheck}>
            <input type="checkbox" checked={alsoDecline} onChange={(e) => setAlsoDecline(e.target.checked)} /> Also turn down {view.applicants.length} waiting applicant{view.applicants.length === 1 ? '' : 's'}
          </label>
        )}
      </ConfirmDialog>
    </section>
  );
}

/** Opening a brief to apply: the budget creators see, and whether they may suggest their own. */
function OpenPanel({ view, onClose }: { view: BriefView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [budget, setBudget] = useState(view.budget ? String(view.budget) : '');
  const [negotiable, setNegotiable] = useState(view.negotiable);
  const wasOpen = view.brief.open_for_applications;
  const save = () =>
    startTransition(async () => {
      const result = await toast.action(() => openBriefToApply({ briefId: view.brief.id, budget, negotiable }));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });
  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      title={
        <>
          <div className={styles.briefTitle}>{wasOpen ? 'Change budget' : 'Open to apply'}</div>
          <span className={styles.meta}>{view.brief.title}</span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending || !parseRupees(budget)}>
            {isPending ? 'Saving' : wasOpen ? 'Save' : 'Open to apply'}
          </Button>
        </>
      }
    >
      <label>
        <span className={styles.label}>Budget per creator (₹)</span>
        <input className={styles.input} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 8,000" autoFocus />
      </label>
      <p className={styles.meta}>{budget.trim() && !parseRupees(budget) ? 'The budget must be a number, like 8,000.' : `For ${workText(briefWork(view.brief))}.`}</p>
      <div className={styles.modeRow} role="radiogroup" aria-label="Can creators suggest their own price">
        <OptionTile option={{ value: 'negotiable', label: 'Open to their price' }} selected={negotiable} multiple={false} onToggle={() => setNegotiable(true)} />
        <OptionTile option={{ value: 'fixed', label: 'Fixed' }} selected={!negotiable} multiple={false} onToggle={() => setNegotiable(false)} />
      </div>
    </SidePanel>
  );
}

/** A creator BCN sent to the brand for approval: where the brand is, and the next step. */
function ReviewRow({ r, canOffer, onOffer }: { r: BrandReview; canOffer: boolean; onOffer: () => void }) {
  const tone = r.status === 'approved' ? 'success' : r.status === 'pending' ? 'warning' : 'danger';
  const label = r.status === 'approved' ? 'Brand approved' : r.status === 'pending' ? 'With the brand' : 'Brand declined';
  return (
    <tr>
      <td>
        <span className={styles.name}>{r.creator.name}</span>
        {r.creator.instagram && (
          <span className={styles.meta}>
            @{r.creator.instagram}
            {r.creator.followers != null ? ` · ${kfmt(r.creator.followers)}` : ''}
          </span>
        )}
      </td>
      <td>
        <span className={styles.meta}>No offer yet</span>
      </td>
      <td>
        <StatusPill status={r.status} tone={tone} label={label} />
        <span className={styles.meta}>
          {r.status === 'pending' ? `Sent ${formatDate(r.sentAt)}` : r.respondedAt ? formatDate(r.respondedAt) : ''}
          {r.brandNote ? ` · “${r.brandNote}”` : ''}
        </span>
      </td>
      <td className={styles.right}>
        {r.status === 'approved' && canOffer && (
          <Button size="small" onClick={onOffer}>
            Send offer
          </Button>
        )}
      </td>
    </tr>
  );
}

/**
 * Pick creators from the roster. Two ways, BCN's choice each time: send each
 * an offer now (their videos and fee), or ask the brand to approve the
 * profiles first and offer once it says yes.
 */
function OfferPanel({ view, roster, preselect, onClose }: { view: BriefView; roster: Roster; preselect: string | null; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'offer' | 'ask'>('offer');
  const [note, setNote] = useState('');
  const onBrief = useMemo(() => new Set([...view.deals.filter((d) => ['offered', 'countered', 'accepted'].includes(d.state)).map((d) => d.creator.id)]), [view]);
  const reviewBy = useMemo(() => new Map(view.reviews.map((r) => [r.creator.id, r])), [view]);
  const [paste, setPaste] = useState('');
  const [pasteNote, setPasteNote] = useState('');
  const applicantBy = useMemo(() => new Map(view.applicants.map((a) => [a.creator.id, a])), [view]);
  // An applicant's own ask is where the offer starts; otherwise the brief's budget.
  // The budget is for the whole job, so it fills a fee by itself only when the job is all one kind.
  const each = briefWork(view.brief);
  const fresh = (id?: string): Line => {
    const total = (id ? applicantBy.get(id)?.suggestedFee : null) ?? view.budget ?? 0;
    const onlyVideos = each.videos > 0 && each.statics === 0;
    const onlyStatics = each.statics > 0 && each.videos === 0;
    return {
      videos: each.videos ? String(each.videos) : '',
      fee: total && onlyVideos ? String(Math.floor(total / each.videos)) : '',
      statics: each.statics ? String(each.statics) : '',
      staticFee: total && onlyStatics ? String(Math.floor(total / each.statics)) : '',
    };
  };
  const [picked, setPicked] = useState<Record<string, Line>>(() => ({
    ...Object.fromEntries(view.shortlisted.map((c) => [c.id, fresh(c.id)])),
    ...(preselect ? { [preselect]: fresh(preselect) } : {}),
  }));

  // Offering waits for a brand that hasn't answered or said no; asking skips creators already sent.
  const blockedWhy = (id: string): string | null => {
    const r = reviewBy.get(id);
    if (!r) return null;
    if (mode === 'offer') return r.status === 'pending' ? 'Waiting for the brand' : r.status === 'changes_requested' ? 'The brand declined' : null;
    return r.status === 'pending' ? 'Already with the brand' : r.status === 'approved' ? 'The brand already approved' : null;
  };
  const match = (c: Roster[number]) => !q || `${c.name} ${c.instagram ?? ''} ${c.city ?? ''} ${c.category ?? ''}`.toLowerCase().includes(q.toLowerCase());
  const list = roster.filter((c) => !onBrief.has(c.id) && match(c)).slice(0, 60);
  const approvedFirst = mode === 'offer' ? roster.filter((c) => reviewBy.get(c.id)?.status === 'approved' && !onBrief.has(c.id) && match(c)) : [];
  const applicantRows = roster.filter((c) => applicantBy.has(c.id) && !onBrief.has(c.id) && match(c));
  const ordered = [...applicantRows, ...approvedFirst, ...view.shortlisted.filter((c) => !list.some((x) => x.id === c.id)), ...list];
  // Everyone ticked stays on screen, even when the search no longer matches them.
  const seen = new Set<string>();
  const rows = [...roster.filter((c) => picked[c.id] && !onBrief.has(c.id)), ...ordered].filter((c) => !seen.has(c.id) && seen.add(c.id));

  const active = Object.entries(picked).filter(([id]) => !blockedWhy(id));
  const lines = active.map(([creatorId, p]) => ({ creatorId, ...lineWork(p) }));
  const total = lines.reduce((s, l) => s + (workTotal(l) || 0), 0);
  const ready = mode === 'ask' ? active.length > 0 : lines.length > 0 && active.every(([, p]) => !lineProblem(p));

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = { ...cur };
      if (next[id]) delete next[id];
      else next[id] = fresh(id);
      return next;
    });
  const setField = (id: string, k: keyof Line, value: string) => setPicked((cur) => ({ ...cur, [id]: { ...cur[id], [k]: value } }));

  /** A column pasted from a sheet: tick everyone who matches an approved creator. */
  const findPasted = () =>
    startTransition(async () => {
      const result = await toast.action(() => matchCreatorList(view.brief.id, paste));
      if (!result?.ok) return;
      const add: Record<string, Line> = {};
      const already: string[] = [];
      const missing: string[] = [];
      for (const m of result.matches) {
        if (!m.creatorId) missing.push(m.line);
        else if (onBrief.has(m.creatorId)) already.push(m.name ?? m.line);
        else add[m.creatorId] = picked[m.creatorId] ?? fresh(m.creatorId);
      }
      setPicked((cur) => ({ ...cur, ...add }));
      setPasteNote(
        [`Ticked ${Object.keys(add).length}.`, already.length ? `Already have an offer: ${already.join(', ')}.` : '', missing.length ? `Not found: ${missing.join(', ')}. Check the spelling, or add them under Creators first.` : ''].filter(Boolean).join(' ')
      );
      if (!missing.length && !already.length) setPaste('');
    });

  const send = () =>
    startTransition(async () => {
      const result = await toast.action(() =>
        mode === 'ask' ? askBrandToApprove({ briefId: view.brief.id, creatorIds: active.map(([id]) => id), note: note.trim() || undefined }) : sendOffers({ briefId: view.brief.id, offers: lines })
      );
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });

  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      aside={mode === 'ask' ? `${active.length} picked` : `${lines.length} picked · ${inr(total)}`}
      title={
        <>
          <div className={styles.briefTitle}>Add creators</div>
          <span className={styles.meta}>
            {mode === 'ask'
              ? 'The brand approves or declines each profile. Offers go out after that.'
              : 'Offers stay open for 48 hours.'}
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={send} disabled={!ready || isPending}>
            {isPending ? 'Sending' : mode === 'ask' ? 'Ask the brand' : `Send ${lines.length || ''} offer${lines.length === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <div className={styles.modeRow} role="radiogroup" aria-label="How to go ahead">
        <OptionTile option={{ value: 'offer', label: 'Send offers' }} selected={mode === 'offer'} multiple={false} onToggle={() => setMode('offer')} />
        <OptionTile option={{ value: 'ask', label: 'Ask the brand first' }} selected={mode === 'ask'} multiple={false} onToggle={() => setMode('ask')} />
      </div>
      {mode === 'ask' && (
        <label className={styles.askNote}>
          <span className={styles.label}>Note for the brand (optional)</span>
          <textarea className={styles.input} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why these creators" />
        </label>
      )}
      <details className={styles.pasteBox}>
        <summary>Paste a list from a sheet</summary>
        <textarea className={styles.textarea} rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'@creatorhandle\nhttps://www.instagram.com/another/\nFull Name'} aria-label="Creators to tick, one per line" />
        <Button variant="secondary" size="small" disabled={isPending || !paste.trim()} onClick={findPasted}>
          Find and tick them
        </Button>
        {pasteNote && <p className={styles.meta}>{pasteNote}</p>}
      </details>
      <input className={styles.input} style={{ width: '100%', marginBottom: 'var(--space-3)' }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, @handle, city or category" aria-label="Search the roster" />
      <div className={styles.picker}>
        {rows.map((c) => {
          const p = picked[c.id];
          const why = blockedWhy(c.id);
          const review = reviewBy.get(c.id);
          return (
            <div key={c.id} className={styles.pickRow}>
              <input type="checkbox" checked={Boolean(p) && !why} disabled={Boolean(why)} onChange={() => toggle(c.id)} aria-label={`Pick ${c.name}`} />
              <div>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.meta}>
                  {[c.instagram ? `@${c.instagram}` : null, c.followers != null ? kfmt(c.followers) : null, c.city, 'rateBand' in c && c.rateBand ? `usually ${c.rateBand}` : null].filter(Boolean).join(' · ')}
                </span>
                {(why || review?.status === 'approved') && <span className={styles.meta}>{why ?? 'Approved by the brand'}</span>}
                {applicantBy.has(c.id) && !why && (
                  <span className={styles.meta}>Applied{applicantBy.get(c.id)!.suggestedFee != null ? `, asks ${inr(applicantBy.get(c.id)!.suggestedFee!)}` : ''}</span>
                )}
              </div>
              {p && !why && mode === 'offer' && (
                <div className={styles.offerLine}>
                  <label>
                    <span className={styles.label}>Videos</span>
                    <input className={styles.input} inputMode="numeric" value={p.videos} onChange={(e) => setField(c.id, 'videos', e.target.value)} placeholder="0" />
                  </label>
                  <label>
                    <span className={styles.label}>Fee per video (₹)</span>
                    <input className={styles.input} inputMode="numeric" value={p.fee} onChange={(e) => setField(c.id, 'fee', e.target.value)} />
                  </label>
                  <label>
                    <span className={styles.label}>Statics</span>
                    <input className={styles.input} inputMode="numeric" value={p.statics} onChange={(e) => setField(c.id, 'statics', e.target.value)} placeholder="0" />
                  </label>
                  <label>
                    <span className={styles.label}>Fee per static (₹)</span>
                    <input className={styles.input} inputMode="numeric" value={p.staticFee} onChange={(e) => setField(c.id, 'staticFee', e.target.value)} />
                  </label>
                  <span className={lineProblem(p) ? styles.meta : styles.money}>{lineProblem(p) ?? `${inr(workTotal(lineWork(p)))} in all`}</span>
                </div>
              )}
            </div>
          );
        })}
        {rows.length === 0 && <p className={styles.empty}>No creators match.</p>}
      </div>
    </SidePanel>
  );
}

/** An agreed deal with no fee on it (from before offers existed): record what was agreed. */
function SetFeePanel({ view, deal, onClose }: { view: BriefView; deal: DealView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fee, setFee] = useState('');
  const [staticFee, setStaticFee] = useState('');
  const work = { ...deal.work, feePerVideo: parseRupees(fee) ?? 0, feePerStatic: parseRupees(staticFee) ?? 0 };
  const ready = (!work.videos || work.feePerVideo > 0) && (!work.statics || work.feePerStatic > 0);
  const save = () =>
    startTransition(async () => {
      const result = await toast.action(() => setAgreedFee({ briefId: view.brief.id, creatorId: deal.creator.id, ...(work.videos ? { feePerVideo: fee } : {}), ...(work.statics ? { feePerStatic: staticFee } : {}) }));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });
  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      title={
        <>
          <div className={styles.briefTitle}>Fee for {deal.creator.name}</div>
          <span className={styles.meta}>
            {workText(deal.work)}. Their invoice is made from this.
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending || !ready}>
            {isPending ? 'Saving' : 'Save fee'}
          </Button>
        </>
      }
    >
      {work.videos > 0 && (
        <label>
          <span className={styles.label}>Fee per video (₹)</span>
          <input className={styles.input} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="e.g. 8,000" autoFocus />
        </label>
      )}
      {work.statics > 0 && (
        <label>
          <span className={styles.label}>Fee per static (₹)</span>
          <input className={styles.input} inputMode="numeric" value={staticFee} onChange={(e) => setStaticFee(e.target.value)} placeholder="e.g. 2,000" />
        </label>
      )}
      {ready && <p className={styles.money}>{inr(workTotal(work))} in all</p>}
    </SidePanel>
  );
}

/** A creator asked for a different fee: accept, counter (optionally final), keep the first offer as final, or withdraw. */
function AnswerPanel({ view, deal, onClose }: { view: BriefView; deal: DealView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const lastBcn = [...deal.history].reverse().find((o) => o.from_party === 'bcn');
  const ask = deal.state === 'countered' ? deal.open : null;
  const [kind, setKind] = useState<'accept' | 'counter' | 'keep' | 'withdraw'>(ask ? 'counter' : 'withdraw');
  const middle = (a: number, b: number) => (a && b ? String(Math.round((a + b) / 2 / 500) * 500 || Math.round((a + b) / 2)) : '');
  const asked = ask ? offerWork(ask) : null;
  const ours = lastBcn ? offerWork(lastBcn) : null;
  const [fee, setFee] = useState(asked && ours ? middle(asked.feePerVideo, ours.feePerVideo) : '');
  const [staticFee, setStaticFee] = useState(asked && ours ? middle(asked.feePerStatic, ours.feePerStatic) : '');
  const counter = { ...(asked ?? deal.work), feePerVideo: parseRupees(fee) ?? 0, feePerStatic: parseRupees(staticFee) ?? 0 };
  const counterReady = (!counter.videos || counter.feePerVideo > 0) && (!counter.statics || counter.feePerStatic > 0);
  const [note, setNote] = useState('');
  const [final, setFinal] = useState(true);
  const others = view.deals.filter((d) => d.state === 'accepted' && d.creator.id !== deal.creator.id);

  const send = () =>
    startTransition(async () => {
      const input = kind === 'counter' ? { kind, ...(counter.videos ? { feePerVideo: fee } : {}), ...(counter.statics ? { feePerStatic: staticFee } : {}), note, final } : { kind };
      const result = await toast.action(() => answerCounter(view.brief.id, deal.creator.id, input as Parameters<typeof answerCounter>[2]));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });

  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      aside={deal.deal.offer_expires_at ? `Until ${formatDate(deal.deal.offer_expires_at)}` : undefined}
      title={
        <>
          <div className={styles.briefTitle}>{deal.creator.name}</div>
          <span className={styles.meta}>
            {deal.creator.instagram ? `@${deal.creator.instagram} · ` : ''}
            {view.brief.title} · {workText(deal.work)}
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Not now
          </Button>
          <Button onClick={send} disabled={isPending || (kind === 'counter' && !counterReady)}>
            {isPending ? 'Sending' : 'Send answer'}
          </Button>
        </>
      }
    >
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Offers</div>
        <div className={styles.thread}>
          {deal.history.map((o) => (
            <div key={o.id} className={o.from_party === 'bcn' ? styles.offer : `${styles.offer} ${styles.offerThem}`}>
              <div className={styles.offerTop}>
                <span>{o.from_party === 'bcn' ? (o.is_final ? 'BCN, final offer' : 'BCN offered') : `${deal.creator.name.split(' ')[0]} asked for`}</span>
                <span>{formatDate(o.created_at)}</span>
              </div>
              <div className={styles.offerAmount}>
                {inr(workTotal(offerWork(o)))} <small>{workSum(offerWork(o))}</small>
              </div>
              {o.reason && <div className={styles.offerNote}>“{o.reason}”</div>}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>On this brief</div>
        <dl className={styles.kv}>
          {view.budget != null && (
            <>
              <dt>Budget per creator</dt>
              <dd>{inr(view.budget)}</dd>
            </>
          )}
          <dt>Others on this brief</dt>
          <dd>{others.length ? others.map((o) => `${inr(o.total)} for ${workText(o.work)}`).join(', ') : 'No one yet'}</dd>
          <dt>Agreed so far</dt>
          <dd>{inr(view.committed)}</dd>
        </dl>
      </div>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Your answer</div>
        <div className={styles.choices}>
          {ask && (
            <label className={styles.choice}>
              <input type="radio" name="answer" checked={kind === 'accept'} onChange={() => setKind('accept')} />
              <div>
                <b>Accept {inr(workTotal(offerWork(ask)))}</b>
                <span>{workSum(offerWork(ask))}</span>
              </div>
            </label>
          )}
          {ask && (
            <div className={kind === 'counter' ? `${styles.choiceBox} ${styles.choiceBoxOn}` : styles.choiceBox}>
              <label className={styles.choiceLabel}>
                <input type="radio" name="answer" checked={kind === 'counter'} onChange={() => setKind('counter')} />
                <div>
                  <b>Counter-offer</b>
                </div>
              </label>
              {kind === 'counter' && (
                <div className={styles.choiceMore}>
                  <div className={styles.fieldRow}>
                    {counter.videos > 0 && (
                      <label>
                        <span className={styles.label}>Fee per video (₹)</span>
                        <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
                      </label>
                    )}
                    {counter.statics > 0 && (
                      <label>
                        <span className={styles.label}>Fee per static (₹)</span>
                        <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={staticFee} onChange={(e) => setStaticFee(e.target.value)} />
                      </label>
                    )}
                  </div>
                  <p className={styles.money}>{counterReady ? `${inr(workTotal(counter))} in all` : 'Set the fee'}</p>
                  <label>
                    <span className={styles.label}>Note (optional)</span>
                    <textarea className={styles.textarea} value={note} onChange={(e) => setNote(e.target.value)} />
                  </label>
                  <label className={styles.inlineCheck}>
                    <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /> Final offer
                  </label>
                </div>
              )}
            </div>
          )}
          {ask && lastBcn && (
            <label className={styles.choice}>
              <input type="radio" name="answer" checked={kind === 'keep'} onChange={() => setKind('keep')} />
              <div>
                <b>Keep {inr(workTotal(offerWork(lastBcn)))} as final</b>
                <span>They accept or decline.</span>
              </div>
            </label>
          )}
          <label className={styles.choice}>
            <input type="radio" name="answer" checked={kind === 'withdraw'} onChange={() => setKind('withdraw')} />
            <div>
              <b>Withdraw the offer</b>
              <span>They are emailed.</span>
            </div>
          </label>
        </div>
      </div>
      {!ask && <p className={styles.meta}>Waiting for {deal.creator.name.split(' ')[0]} to answer.</p>}
    </SidePanel>
  );
}
