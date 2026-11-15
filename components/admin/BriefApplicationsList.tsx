'use client';

import { useMemo, useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import BrandAvatar from '@/components/shared/BrandAvatar';
import CreatorPreview from './CreatorPreview';
import { useConfirm } from '@/components/shared/useConfirm';
import { toast } from '@/lib/toast';
import { addManyToShortlist, declineApplicant } from '@/app/actions/brief';
import type { AdminApplicationRow } from '@/lib/data/brief';
import type { CreatorRow } from '@/lib/data/admin';
import { RATE_BAND_OPTIONS } from '@/lib/options';
import { formatFollowers } from '@/lib/sampleLinks';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

type Sort = 'newest' | 'followers';

const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const followersOf = (c?: CreatorRow) => Math.max(0, ...(c?.social_profiles.map((p) => p.follower_count ?? 0) ?? [0]));

/**
 * Who applied to THIS brief through Find work, waiting for BCN, at the top
 * of the brief's Actions tab. Compare them (sort by followers, filter by
 * city, language, rate band), preview their work, then add or decline one
 * or several at once — every one of those asks first.
 */
export default function BriefApplicationsList({
  briefId,
  brandId,
  applications,
  approvedCreators,
}: {
  briefId: string;
  brandId: string;
  applications: AdminApplicationRow[];
  approvedCreators: CreatorRow[];
}) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPending, startTransition] = useTransition();
  const [previewing, setPreviewing] = useState<AdminApplicationRow | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>('newest');
  const [city, setCity] = useState('all');
  const [language, setLanguage] = useState('all');
  const [rateBand, setRateBand] = useState('all');

  const creatorById = useMemo(() => new Map(approvedCreators.map((c) => [c.id, c])), [approvedCreators]);
  const cities = useMemo(
    () => Array.from(new Set(applications.map((a) => creatorById.get(a.creatorId)?.city).filter(Boolean) as string[])).sort(),
    [applications, creatorById]
  );
  const languages = useMemo(
    () => Array.from(new Set(applications.flatMap((a) => creatorById.get(a.creatorId)?.languages ?? []))).sort(),
    [applications, creatorById]
  );

  const visible = applications
    .filter((a) => {
      const c = creatorById.get(a.creatorId);
      return (
        (city === 'all' || c?.city === city) &&
        (language === 'all' || c?.languages.includes(language)) &&
        (rateBand === 'all' || c?.rate_band === rateBand)
      );
    })
    .sort((a, b) => {
      if (sort === 'followers') return followersOf(creatorById.get(b.creatorId)) - followersOf(creatorById.get(a.creatorId));
      return b.appliedAt.localeCompare(a.appliedAt);
    });

  const chosen = applications.filter((a) => selected.has(a.id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = (list: AdminApplicationRow[], decision: 'add' | 'decline') => {
    setError('');
    setNotice('');
    startTransition(async () => {
      if (decision === 'add') {
        const result = await addManyToShortlist(
          briefId,
          brandId,
          list.map((a) => a.creatorId)
        );
        if (toast.result(result)) setNotice(result.message);
        else setError(result.message);
      } else {
        let failed = 0;
        for (const a of list) if (!(await declineApplicant(a.id, briefId, brandId)).ok) failed++;
        if (failed) {
          setError(`${failed} could not be declined. Try again.`);
          toast.error('Some weren’t declined', `${failed} could not be declined. Try again.`);
        } else {
          setNotice(`Declined ${list.length}. They see "Declined" in Find work.`);
          toast.success(`Declined ${list.length}`, 'They see "Declined" in Find work.');
        }
      }
      setSelected(new Set());
      setPreviewing(null);
    });
  };

  const ask = (list: AdminApplicationRow[], decision: 'add' | 'decline') => {
    const names = list.map((a) => a.creatorName).join(', ');
    const one = list.length === 1;
    confirm(
      decision === 'add'
        ? {
            title: one ? `Shortlist ${names}?` : `Shortlist ${list.length} applicants?`,
            message: `${one ? `${names} is` : `${names}. Each is`} shortlisted, not told yet. Send them an offer from the campaign (Briefs, Add creators): they join the brief when they accept it.`,
            confirmLabel: one ? 'Shortlist' : `Shortlist all ${list.length}`,
          }
        : {
            title: one ? `Decline ${names}'s application?` : `Decline ${list.length} applications?`,
            message: `${names} ${one ? 'sees' : 'see'} "Declined" on this brief in Find work. Nobody is emailed.`,
            confirmLabel: one ? 'Decline application' : `Decline ${list.length}`,
            danger: true,
          },
      () => run(list, decision)
    );
  };

  if (applications.length === 0) {
    return notice ? <p className={styles.authNoteOk}>{notice}</p> : null;
  }

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <p className={`${styles.cardTitle} u-mb-0`}>
          Applied through Find work ({applications.length})
        </p>
        <div className={`${styles.filterBar} u-mb-0`}>
          <select className={styles.filterSelect} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="followers">Most followers</option>
          </select>
          {cities.length > 1 && (
            <select className={styles.filterSelect} value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
              <option value="all">Any city</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          {languages.length > 1 && (
            <select className={styles.filterSelect} value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              <option value="all">Any language</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {titleCase(l)}
                </option>
              ))}
            </select>
          )}
          <select className={styles.filterSelect} value={rateBand} onChange={(e) => setRateBand(e.target.value)} aria-label="Rate band">
            <option value="all">Any rate</option>
            {RATE_BAND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className={`${styles.muted} u-mt-2`}>
        Tick several to add or decline them together.
      </p>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      {chosen.length > 0 && (
        <div className={styles.selectionBar}>
          <span>
            <strong>{chosen.length} selected:</strong> {chosen.map((a) => a.creatorName).join(', ')}
          </span>
          <span className={styles.ctaGroup}>
            <Button variant="ghost" size="small" disabled={isPending} onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask(chosen, 'decline')}>
              Decline {chosen.length}
            </Button>
            <Button variant="primary" size="small" disabled={isPending} onClick={() => ask(chosen, 'add')}>
              Add {chosen.length} to shortlist
            </Button>
          </span>
        </div>
      )}

      {visible.length === 0 && <p className={styles.muted}>No applicant matches these filters.</p>}

      {visible.map((a) => {
        const creator = creatorById.get(a.creatorId);
        const handle = creator?.social_profiles[0]?.handle;
        const followers = followersOf(creator);
        const rate = RATE_BAND_OPTIONS.find((o) => o.value === creator?.rate_band)?.label;
        const facts = [
          handle && `@${handle.replace(/^@/, '')}`,
          followers ? `${formatFollowers(followers)} followers` : null,
          creator?.city,
          creator?.languages.map(titleCase).join(', '),
          rate,
        ].filter(Boolean);
        return (
          <div key={a.id} className={styles.applicantRow}>
            <input className="u-mt-3"
              type="checkbox"
              checked={selected.has(a.id)}
              onChange={() => toggle(a.id)}
              aria-label={`Select ${a.creatorName}`}
            />
            <BrandAvatar name={a.creatorName} size={36} />
            <div className={styles.applicantMain}>
              <div className={styles.queueRowHead}>
                <span className={styles.name}>{a.creatorName}</span>
                <span className={styles.muted}>Applied {formatDate(a.appliedAt)}</span>
              </div>
              {facts.length > 0 && <p className={styles.muted}>{facts.join(' · ')}</p>}
              {a.suggestedFee != null && (
                <p className={styles.applicantMessage}>
                  <strong>Asks ₹{a.suggestedFee.toLocaleString('en-IN')} a video.</strong> {a.feeReason ? `“${a.feeReason}”` : ''}
                </p>
              )}
              <p className={styles.applicantMessage}>{a.message ? `“${a.message}”` : a.suggestedFee != null ? null : 'No message'}</p>
              {creator && (
                <button type="button" className={styles.applicantLink} onClick={() => setPreviewing(a)}>
                  Preview profile and work
                </button>
              )}
            </div>
            <div className={styles.applicantActions}>
              <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask([a], 'decline')}>
                Decline
              </Button>
              <Button variant="primary" size="small" disabled={isPending} onClick={() => ask([a], 'add')}>
                Add to shortlist
              </Button>
            </div>
          </div>
        );
      })}

      {confirmDialog}

      {previewing && creatorById.get(previewing.creatorId) && (
        <CreatorPreview
          creator={creatorById.get(previewing.creatorId)!}
          message={previewing.message}
          onClose={() => setPreviewing(null)}
          actions={
            <>
              <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask([previewing], 'decline')}>
                Decline
              </Button>
              <Button variant="primary" size="small" disabled={isPending} onClick={() => ask([previewing], 'add')}>
                Add to shortlist
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
