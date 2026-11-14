'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { AlertTriangle, ExternalLink, X } from 'lucide-react';
import Button from '@/components/shared/Button';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { useConfirm } from '@/components/shared/useConfirm';
import { NoteField } from './CreatorDetailsFields';
import CreatorJourneyDetail from './CreatorJourney';
import { adminSetDecision, removeFromShortlist } from '@/app/actions/brief';
import { hasStarted, NEXT_LABEL, WHO_LABEL } from '@/lib/tracker';
import { formatFollowers, socialProfileUrl } from '@/lib/sampleLinks';
import { safeHref } from '@/lib/safeUrl';
import { ROUTES } from '@/lib/routes';
import type { SheetRow } from './CampaignSheet';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

/**
 * Everything about one creator on a campaign, in a side panel over the
 * sheet: where they are and what's next, then each step (the one to do
 * open; products and their return on Product shipping; pay, invoice and
 * Mark paid on Payment), then BCN's note (agreement, shipping, script, video,
 * done, paid) with the one that needs doing open.
 */
export default function CreatorPanel({
  row,
  briefId,
  brandId,
  productNeeded,
  productReturn,
  canSeePayments,
  onClose,
}: {
  row: SheetRow;
  briefId: string;
  brandId: string;
  productNeeded: boolean;
  /** The product goes back after the shoot (shown on Product shipping). */
  productReturn: boolean;
  canSeePayments: boolean;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const { entry: e, stage } = row;
  const instagram = e.instagramHandle ? socialProfileUrl('instagram', e.instagramHandle) : null;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const decide = (decision: 'accepted' | 'rejected') =>
    confirm(
      decision === 'accepted'
        ? {
            title: `Confirm ${e.fullName} for this campaign?`,
            message: 'They move on to agreeing the rate. They are not emailed.',
            confirmLabel: 'Confirm creator',
          }
        : {
            title: `Take ${e.fullName} off this campaign?`,
            message: 'They stay on the brief as "Not going ahead", so you can bring them back later. They are not emailed.',
            confirmLabel: 'Not going ahead',
            danger: true,
          },
      () =>
        startTransition(async () => {
          setError('');
          const result = await toast.action(() => adminSetDecision(briefId, e.creatorId, decision, brandId));
          if (!result) return;
          if (!result.ok) setError(result.message);
        })
    );

  const remove = () =>
    confirm(
      {
        title: `Remove ${e.fullName} from this campaign?`,
        message: hasStarted(e)
          ? "BCN has already started with them here. Their agreement, shipping, video and payment records for this campaign are deleted with them. This can't be undone. To keep the record, use Not going ahead instead."
          : 'They come off the campaign and it leaves their My campaigns. They are not emailed.',
        confirmLabel: 'Remove from campaign',
        danger: true,
      },
      () =>
        startTransition(async () => {
          setError('');
          const result = await toast.action(() => removeFromShortlist(briefId, brandId, e.creatorId));
          if (!result) return;
          if (!result.ok) {
            setError(result.message);
            return;
          }
          onClose();
        })
    );

  return (
    <div className={styles.drawerScrim} onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label={`${e.fullName} on this campaign`}>
        <header className={styles.drawerHead}>
          <BrandAvatar name={e.fullName} size={44} />
          <div className={styles.pickWho}>
            <span className={styles.drawerName}>{e.fullName}</span>
            <span className={styles.muted}>
              {e.instagramHandle ? (
                <a href={safeHref(instagram)} target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
                  @{e.instagramHandle} <ExternalLink size={11} aria-hidden="true" />
                </a>
              ) : (
                'No Instagram'
              )}
              {e.instagramFollowers != null && ` · ${formatFollowers(e.instagramFollowers)} followers`}
              {e.city && ` · ${e.city}`}
            </span>
          </div>
          <button ref={closeRef} type="button" className={styles.drawerClose} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className={styles.drawerBody}>
          {confirmDialog}
          <section className={styles.panelStage}>
            <span className={styles.stageCell}>
              <span className={styles.whoDot} data-who={stage.who} aria-hidden="true" />
              <span>
                <strong>{stage.label}</strong>
                <span className={styles.sheetSub}>
                  {WHO_LABEL[stage.who]}
                  {stage.next && ` · next: ${NEXT_LABEL[stage.next].toLowerCase()}`}
                </span>
              </span>
            </span>
            {stage.warnings.map((w) => (
              <span key={w} className={styles.warnTag}>
                <AlertTriangle size={12} aria-hidden="true" /> {w}
              </span>
            ))}
            {row.overdue > 0 && <span className={styles.overdueBadge}>Video {row.overdue} days late</span>}
            {e.decision === 'pending' && (
              <span className={styles.ctaGroup}>
                <Button variant="primary" size="small" disabled={isPending} onClick={() => decide('accepted')}>
                  Confirm creator
                </Button>
                <Button variant="ghost" size="small" disabled={isPending} onClick={() => decide('rejected')}>
                  Not going ahead
                </Button>
              </span>
            )}
            {e.decision === 'rejected' && (
              <span className={styles.ctaGroup}>
                <Button variant="secondary" size="small" disabled={isPending} onClick={() => decide('accepted')}>
                  Bring back and confirm
                </Button>
              </span>
            )}
            {error && <p className={styles.queueError}>{error}</p>}
          </section>

          {e.decision === 'accepted' && (
            <section>
              <p className={styles.filterLabel}>Steps</p>
              <CreatorJourneyDetail
                briefId={briefId}
                creatorId={e.creatorId}
                brandId={brandId}
                journey={e.journey}
                deliverables={e.deliverables}
                shippingAddress={e.shippingAddress}
                approvals={e.approvals}
                productNeeded={productNeeded}
                productReturn={productReturn}
                pay={row.pay}
                tracking={e.tracking}
                canSeePayments={canSeePayments}
              />
            </section>
          )}

          <section>
            <p className={styles.filterLabel}>Note</p>
            <NoteField key={e.creatorId} briefId={briefId} brandId={brandId} creatorId={e.creatorId} tracking={e.tracking} />
          </section>
        </div>

        <footer className={styles.drawerFoot}>
          <span style={{ marginRight: 'auto' }}>
            <Button variant="danger" size="small" disabled={isPending} onClick={remove}>
              Remove from campaign
            </Button>
          </span>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${e.creatorId}`}>
            Full profile
          </Button>
          <Button variant="secondary" size="small" onClick={onClose}>
            Close
          </Button>
        </footer>
      </aside>
    </div>
  );
}
