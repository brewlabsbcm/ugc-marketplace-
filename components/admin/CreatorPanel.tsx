'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { AlertTriangle, ExternalLink, X } from '@/components/ui/icons';
import Button from '@/components/shared/Button';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { useConfirm } from '@/components/shared/useConfirm';
import { NoteField } from './CreatorDetailsFields';
import CreatorJourneyDetail from './CreatorJourney';
import { removeFromShortlist } from '@/app/actions/brief';
import { hasStarted, NEXT_LABEL, WHO_LABEL } from '@/lib/tracker';
import { formatFollowers, socialProfileUrl } from '@/lib/sampleLinks';
import { safeHref } from '@/lib/safeUrl';
import { ROUTES } from '@/lib/routes';
import type { SheetRow } from './CampaignSheet';
import CreatorSituations from './CreatorSituations';
import { DropCreator } from './campaigns/DropCreator';
import { scheduleFor } from '@/lib/creatorSchedule';
import type { CreatorExtras } from '@/lib/data/creatorExtras';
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
  campaignHref,
  onClose,
  situation,
}: {
  /** Dates, problems and what BCN can do about them. */
  situation: {
    extras: CreatorExtras | null;
    finalDelivery: string | null;
    paused: boolean;
    open: boolean;
    scriptNeedsBrand: boolean;
    canDrop: boolean;
    canPay: boolean;
    /** The owner or a Super Admin. Others read. */
    canRun: boolean;
    campaignId: string;
  };
  row: SheetRow;
  briefId: string;
  brandId: string;
  productNeeded: boolean;
  /** The product goes back after the shoot (shown on Product shipping). */
  productReturn: boolean;
  canSeePayments: boolean;
  /** The campaign page this brief belongs to. */
  campaignHref: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const { entry: e, stage } = row;
  const instagram = e.instagramHandle ? socialProfileUrl('instagram', e.instagramHandle) : null;
  const schedule = scheduleFor(e, { finalDelivery: situation.finalDelivery, extraDays: situation.extras?.extraDays ?? 0, paused: situation.paused, needsProduct: productNeeded });
  const dropped = e.decision === 'rejected';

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

  const remove = () =>
    confirm(
      {
        title: `Remove ${e.fullName} from this campaign?`,
        message: hasStarted(e)
          ? "Their records on this brief are deleted. This can’t be undone."
          : 'They come off the brief.',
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
            {row.overdue > 0 && <span className={styles.overdueBadge}>{row.overdue} days late</span>}
            {error && <p className={styles.queueError}>{error}</p>}
          </section>

          {e.decision === 'accepted' && situation.extras?.terms && (
            <section>
              <p className={styles.filterLabel}>Agreed (put these in the agreement)</p>
              <p className={styles.muted}>{situation.extras.terms}</p>
            </section>
          )}

          {e.decision === 'accepted' && (
            <section>
              <p className={styles.filterLabel}>Steps</p>
              {!situation.canRun && <p className={styles.muted}>Only the campaign’s owner or a Super Admin can change these.</p>}
              <CreatorJourneyDetail
                readOnly={!situation.canRun}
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
                paymentsHref={`${campaignHref}?tab=payments`}
                scriptNeedsBrand={situation.scriptNeedsBrand}
              />
            </section>
          )}

          {e.decision === 'accepted' && situation.extras && (
            <section>
              <CreatorSituations
                briefId={briefId}
                creatorId={e.creatorId}
                extras={situation.extras}
                schedule={schedule}
                productShipped={productNeeded && e.journey.shippingStatus !== 'not_shipped'}
                open={situation.canRun && situation.open && !e.journey.completedAt}
                canRun={situation.canRun}
                canPay={situation.canPay}
              />
            </section>
          )}

          {situation.canRun && (
            <section>
              <p className={styles.filterLabel}>Note</p>
              <NoteField key={e.creatorId} briefId={briefId} brandId={brandId} creatorId={e.creatorId} tracking={e.tracking} />
            </section>
          )}
        </div>

        <footer className={styles.drawerFoot}>
          <span style={{ marginRight: 'auto' }}>
            {!dropped && e.decision === 'accepted' && situation.canDrop && situation.open && !e.journey.paymentCompletedAt && (
              <DropCreator campaignId={situation.campaignId} creatorId={e.creatorId} name={e.fullName} total={`₹${(situation.extras?.total ?? row.pay ?? 0).toLocaleString('en-IN')}`} contentFee={situation.extras?.contentFee ?? 0} productSent={productNeeded && e.journey.shippingStatus !== 'not_shipped'} />
            )}
            {e.decision !== 'accepted' && situation.canRun && (
              <Button variant="danger" size="small" disabled={isPending} onClick={remove}>
                Remove from campaign
              </Button>
            )}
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
