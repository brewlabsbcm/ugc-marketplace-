'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import SidePanel from '@/components/shared/SidePanel';
import { sendOffers, answerCounter } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';
import type { BriefView, CreatorCard, DealView } from '@/lib/data/campaigns';
import styles from './campaigns.module.css';

type Roster = (CreatorCard & { rateBand: string | null; category: string | null })[];
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const kfmt = (n: number | null) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 100) / 10}K` : String(n));

const STATE: Record<string, { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; label: string }> = {
  offered: { tone: 'info', label: 'Offer sent' },
  countered: { tone: 'warning', label: 'Asked for more' },
  accepted: { tone: 'success', label: 'Agreed' },
  declined: { tone: 'danger', label: 'Declined' },
  withdrawn: { tone: 'neutral', label: 'Withdrawn' },
  expired: { tone: 'neutral', label: 'Offer expired' },
};

function Deal({ v }: { v: { videos: number; fee: number; dim?: boolean } }) {
  return (
    <span className={v.dim ? undefined : styles.money}>
      {v.videos} <span className={styles.x}>×</span>
      {inr(v.fee)} <span className={styles.x}>=</span>
      {inr(v.videos * v.fee)}
    </span>
  );
}

/**
 * One brief inside a campaign: its creators and their deals (videos x fee
 * each), the offers still open, and the two things BCN does here: add
 * creators with an offer each, and answer a creator who asked for more.
 * The production work (script, product, videos) stays on the brief's own
 * page, linked from here.
 */
export default function BriefDeals({ view, roster, briefHref, campaignLive }: { view: BriefView; roster: Roster; briefHref: string; campaignLive: boolean }) {
  const [adding, setAdding] = useState(false);
  const [answering, setAnswering] = useState<DealView | null>(null);
  const b = view.brief;
  const wanted = b.videos_wanted;
  const countered = view.deals.filter((d) => d.state === 'countered').length;

  return (
    <section className={styles.brief} id={`brief-${b.id}`}>
      <div className={styles.briefHead}>
        <div>
          <div className={styles.briefTitle}>{b.title}</div>
          <span className={styles.meta}>
            {b.open_for_applications ? 'Open to apply' : 'Picked by BCN'}
            {view.feePerVideo != null ? ` · starts at ${inr(view.feePerVideo)} a video` : ''}
            {view.negotiable ? ', negotiable' : ', fixed fee'}
            {b.deadline ? ` · due ${formatDate(b.deadline)}` : ''}
          </span>
          <span className={styles.meta}>
            {view.placed} {wanted ? `of ${wanted} ` : ''}videos placed · {inr(view.committed)} committed
            {countered ? ` · ${countered} asked for more` : ''}
          </span>
        </div>
        <div className={styles.briefActions}>
          <Button href={briefHref} variant="secondary" size="small">
            Scripts and videos
          </Button>
          {campaignLive && (
            <Button size="small" onClick={() => setAdding(true)}>
              Add creators
            </Button>
          )}
        </div>
      </div>

      {view.deals.length === 0 && view.shortlisted.length === 0 ? (
        <p className={styles.empty}>No creators yet. Add creators and send each one an offer: their number of videos and their fee.</p>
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
                  <Deal v={{ videos: d.videos, fee: d.feePerVideo, dim: d.state !== 'accepted' }} />
                  {d.state === 'countered' && d.open && (
                    <span className={styles.meta}>
                      Asks {inr(d.open.fee_per_video)} a video: {inr(d.open.videos * d.open.fee_per_video)}
                    </span>
                  )}
                </td>
                <td>
                  <StatusPill status={d.state} tone={STATE[d.state].tone} label={d.state === 'accepted' ? `${d.approvedVideos} of ${d.videos} approved` : STATE[d.state].label} />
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
                </td>
              </tr>
            ))}
            {view.shortlisted.map((c) => (
              <tr key={c.id}>
                <td>
                  <span className={styles.name}>{c.name}</span>
                  {c.instagram && <span className={styles.meta}>@{c.instagram}</span>}
                </td>
                <td>
                  <span className={styles.meta}>No fee agreed yet</span>
                </td>
                <td>
                  <StatusPill status="shortlisted" label="Shortlisted" />
                </td>
                <td className={styles.right} />
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {adding && <OfferPanel view={view} roster={roster} onClose={() => setAdding(false)} />}
      {answering && <AnswerPanel view={view} deal={answering} onClose={() => setAnswering(null)} />}
    </section>
  );
}

/** Pick creators from the roster, set each one's videos and fee, send the offers. */
function OfferPanel({ view, roster, onClose }: { view: BriefView; roster: Roster; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState('');
  const onBrief = useMemo(() => new Set([...view.deals.filter((d) => ['offered', 'countered', 'accepted'].includes(d.state)).map((d) => d.creator.id)]), [view]);
  const [picked, setPicked] = useState<Record<string, { videos: string; fee: string }>>(() =>
    Object.fromEntries(view.shortlisted.map((c) => [c.id, { videos: String(view.brief.videos_needed ?? 1), fee: view.feePerVideo ? String(view.feePerVideo) : '' }]))
  );
  const list = roster.filter((c) => !onBrief.has(c.id) && (!q || `${c.name} ${c.instagram ?? ''} ${c.city ?? ''} ${c.category ?? ''}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  const lines = Object.entries(picked).map(([creatorId, p]) => ({ creatorId, videos: Number(p.videos) || 0, feePerVideo: Number(p.fee.replace(/[^0-9]/g, '')) || 0 }));
  const total = lines.reduce((s, l) => s + l.videos * l.feePerVideo, 0);
  const ready = lines.length > 0 && lines.every((l) => l.videos >= 1 && l.feePerVideo >= 1);

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = { ...cur };
      if (next[id]) delete next[id];
      else next[id] = { videos: String(view.brief.videos_needed ?? 1), fee: view.feePerVideo ? String(view.feePerVideo) : '' };
      return next;
    });
  const setField = (id: string, k: 'videos' | 'fee', value: string) => setPicked((cur) => ({ ...cur, [id]: { ...cur[id], [k]: value } }));

  const send = () =>
    startTransition(async () => {
      const result = await toast.action(() => sendOffers({ briefId: view.brief.id, offers: lines }));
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
      aside={`${lines.length} picked · ${inr(total)}`}
      title={
        <>
          <div className={styles.briefTitle}>Add creators</div>
          <span className={styles.meta}>Tick creators, then set each one’s videos and fee per video. Each sees only their own offer and has 48 hours to answer.</span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={send} disabled={!ready || isPending}>
            {isPending ? 'Sending' : `Send ${lines.length || ''} offer${lines.length === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <input className={styles.input} style={{ width: '100%', marginBottom: 'var(--space-3)' }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, @handle, city or category" aria-label="Search the roster" />
      <div className={styles.picker}>
        {[...view.shortlisted.filter((c) => !list.some((x) => x.id === c.id)), ...list].map((c) => {
          const p = picked[c.id];
          return (
            <div key={c.id} className={styles.pickRow}>
              <input type="checkbox" checked={Boolean(p)} onChange={() => toggle(c.id)} aria-label={`Pick ${c.name}`} />
              <div>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.meta}>
                  {[c.instagram ? `@${c.instagram}` : null, c.followers != null ? kfmt(c.followers) : null, c.city, 'rateBand' in c && c.rateBand ? `usually ${c.rateBand}` : null].filter(Boolean).join(' · ')}
                </span>
              </div>
              {p ? (
                <>
                  <label>
                    <span className={styles.label}>Videos</span>
                    <input className={styles.input} inputMode="numeric" value={p.videos} onChange={(e) => setField(c.id, 'videos', e.target.value)} />
                  </label>
                  <label>
                    <span className={styles.label}>Fee per video</span>
                    <input className={styles.input} inputMode="numeric" value={p.fee} onChange={(e) => setField(c.id, 'fee', e.target.value)} placeholder="₹" />
                  </label>
                </>
              ) : (
                <>
                  <span />
                  <span />
                </>
              )}
            </div>
          );
        })}
        {list.length === 0 && <p className={styles.empty}>No one matches. Try another name or city.</p>}
      </div>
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
  const [fee, setFee] = useState(ask && lastBcn ? String(Math.round((ask.fee_per_video + lastBcn.fee_per_video) / 2 / 500) * 500) : '');
  const [note, setNote] = useState('');
  const [final, setFinal] = useState(true);
  const others = view.deals.filter((d) => d.state === 'accepted' && d.creator.id !== deal.creator.id);

  const send = () =>
    startTransition(async () => {
      const input = kind === 'counter' ? { kind, feePerVideo: fee, note, final } : { kind };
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
            {view.brief.title} · {deal.videos} video{deal.videos === 1 ? '' : 's'}
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Not now
          </Button>
          <Button onClick={send} disabled={isPending || (kind === 'counter' && !Number(fee.replace(/[^0-9]/g, '')))}>
            {isPending ? 'Sending' : 'Send answer'}
          </Button>
        </>
      }
    >
      <div className={styles.section}>
        <div className={styles.sectionTitle}>The offer so far</div>
        <div className={styles.thread}>
          {deal.history.map((o) => (
            <div key={o.id} className={o.from_party === 'bcn' ? styles.offer : `${styles.offer} ${styles.offerThem}`}>
              <div className={styles.offerTop}>
                <span>{o.from_party === 'bcn' ? (o.is_final ? 'BCN, final offer' : 'BCN offered') : `${deal.creator.name.split(' ')[0]} asked for`}</span>
                <span>{formatDate(o.created_at)}</span>
              </div>
              <div className={styles.offerAmount}>
                {inr(o.videos * o.fee_per_video)}{' '}
                <small>
                  {o.videos} × {inr(o.fee_per_video)}
                </small>
              </div>
              {o.reason && <div className={styles.offerNote}>“{o.reason}”</div>}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>To help you decide</div>
        <dl className={styles.kv}>
          <dt>Brief fee</dt>
          <dd>{view.feePerVideo != null ? `${inr(view.feePerVideo)} a video` : 'Not set'}</dd>
          <dt>Others on this brief</dt>
          <dd>{others.length ? others.map((o) => `${o.videos} at ${inr(o.feePerVideo)}`).join(', ') : 'No one agreed yet'}</dd>
          <dt>Committed so far</dt>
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
                <b>Accept {inr(ask.videos * ask.fee_per_video)}</b>
                <span>
                  {ask.videos} × {inr(ask.fee_per_video)}. Their agreement goes out next.
                </span>
              </div>
            </label>
          )}
          {ask && (
            <div className={kind === 'counter' ? `${styles.choiceBox} ${styles.choiceBoxOn}` : styles.choiceBox}>
              <label className={styles.choiceLabel}>
                <input type="radio" name="answer" checked={kind === 'counter'} onChange={() => setKind('counter')} />
                <div>
                  <b>Counter-offer</b>
                  <span>Meet them somewhere in between.</span>
                </div>
              </label>
              {kind === 'counter' && (
                <div className={styles.choiceMore}>
                  <div className={styles.fieldRow}>
                    <label>
                      <span className={styles.label}>Fee per video</span>
                      <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
                    </label>
                    <div>
                      <span className={styles.label}>Total</span>
                      <p className={styles.money}>{inr((Number(fee.replace(/[^0-9]/g, '')) || 0) * deal.videos)}</p>
                    </div>
                  </div>
                  <label>
                    <span className={styles.label}>Note to them (optional)</span>
                    <textarea className={styles.textarea} value={note} onChange={(e) => setNote(e.target.value)} />
                  </label>
                  <label className={styles.inlineCheck}>
                    <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /> Final offer: they can accept or decline, not counter again
                  </label>
                </div>
              )}
            </div>
          )}
          {ask && lastBcn && (
            <label className={styles.choice}>
              <input type="radio" name="answer" checked={kind === 'keep'} onChange={() => setKind('keep')} />
              <div>
                <b>Keep {inr(lastBcn.videos * lastBcn.fee_per_video)}, no more negotiation</b>
                <span>Your offer stands as final. They accept or decline.</span>
              </div>
            </label>
          )}
          <label className={styles.choice}>
            <input type="radio" name="answer" checked={kind === 'withdraw'} onChange={() => setKind('withdraw')} />
            <div>
              <b>Withdraw the offer</b>
              <span>They get a short note. Their videos go back to placing.</span>
            </div>
          </label>
        </div>
      </div>
      {!ask && <p className={styles.meta}>Waiting on {deal.creator.name.split(' ')[0]} to answer. You can withdraw the offer meanwhile.</p>}
    </SidePanel>
  );
}
