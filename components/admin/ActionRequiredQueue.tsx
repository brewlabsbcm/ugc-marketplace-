'use client';

import { useMemo, useState, useTransition } from 'react';
import DeliverableReview from './DeliverableReview';
import Button from '@/components/shared/Button';
import { receiveMou, updateShipping } from '@/app/actions/journey';
import type { ActionRequiredItem, ActionRequiredKind } from '@/lib/data/brief';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

type KindFilter = 'all' | ActionRequiredKind;

const KIND_LABEL: Record<ActionRequiredKind, string> = {
  // Always video — a script is never a review item (see lib/data/brief.ts's
  // getActionRequiredItems, filtered by type at the query itself).
  deliverable: 'Video',
  brand_approval: 'Brand approval',
  mou: 'MOU',
  shipping: 'Shipping',
};

function QuickAction({ item, onDone }: { item: ActionRequiredItem; onDone: () => void }) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  if (item.kind === 'brand_approval') {
    return (
      <Button variant="ghost" size="small" href={`${ROUTES.admin.brands}/${item.brandId}/briefs/${item.briefId}`}>
        Open brief
      </Button>
    );
  }

  if (item.kind === 'mou') {
    const markReceived = () => {
      setError('');
      startTransition(async () => {
        const result = await receiveMou(item.briefId, item.creatorId, item.brandId);
        if (!result.ok) setError(result.message);
        else onDone();
      });
    };
    return (
      <div>
        <Button variant="secondary" size="small" disabled={isPending} onClick={markReceived}>
          Mark received
        </Button>
        {error && <p className={styles.queueError}>{error}</p>}
      </div>
    );
  }

  // shipping
  const markShipped = () => {
    setError('');
    startTransition(async () => {
      const result = await updateShipping(item.briefId, item.creatorId, item.brandId, 'shipped', '');
      if (!result.ok) setError(result.message);
      else onDone();
    });
  };
  return (
    <div>
      <Button variant="secondary" size="small" disabled={isPending} onClick={markShipped}>
        Mark shipped
      </Button>
      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

/**
 * Everything on admin's desk across every brief, not just video review —
 * replaces the old ApprovalsQueue. Video rows reuse DeliverableReview
 * unchanged (script never appears here at all — see getActionRequiredItems);
 * the other three kinds are simple record-now actions, since admin isn't
 * reviewing anything there, just marking that something already happened
 * (or nudging the brand for a decision that's theirs to make).
 */
export default function ActionRequiredQueue({ items }: { items: ActionRequiredItem[] }) {
  const [list, setList] = useState(items);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [brandFilter, setBrandFilter] = useState('all');

  const brands = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of list) seen.set(item.brandId, item.brandName);
    return Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [list]);

  const visible = useMemo(
    () =>
      list.filter(
        (item) => (kindFilter === 'all' || item.kind === kindFilter) && (brandFilter === 'all' || item.brandId === brandFilter)
      ),
    [list, kindFilter, brandFilter]
  );

  const dismiss = (item: ActionRequiredItem) => {
    setList((prev) => prev.filter((i) => !(i.kind === item.kind && i.briefId === item.briefId && i.creatorId === item.creatorId)));
  };

  if (list.length === 0) {
    return (
      <div className={styles.queueEmpty}>
        <p className={styles.name}>Nothing needs you right now.</p>
        <p className={styles.muted}>Every brief is caught up — videos, MOUs, and shipping.</p>
      </div>
    );
  }

  const countOf = (kind: ActionRequiredKind) => list.filter((i) => i.kind === kind).length;

  return (
    <div>
      <div className={styles.queueHead}>
        <div className={styles.queueCounts}>
          <span className={styles.pendingBadge}>{list.length} pending</span>
          <span>{countOf('deliverable')} video</span>
          <span>{countOf('brand_approval')} brand approval</span>
          <span>{countOf('mou')} MOU</span>
          <span>{countOf('shipping')} shipping</span>
        </div>
        <div className={styles.filterBar} style={{ marginBottom: 0 }}>
          <select className={styles.filterSelect} value={kindFilter} onChange={(e) => setKindFilter(e.target.value as KindFilter)}>
            <option value="all">All types</option>
            {(Object.entries(KIND_LABEL) as [ActionRequiredKind, string][]).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select className={styles.filterSelect} value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
            <option value="all">All brands</option>
            {brands.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 && <p className={styles.muted}>Nothing matches this filter.</p>}

      {visible.map((item) => (
        <div key={`${item.kind}-${item.briefId}-${item.creatorId}`} className={styles.queueRow}>
          <div className={styles.queueRowHead}>
            <span className={styles.name}>{item.creatorName}</span>
            <span className={styles.queueBrand}>
              {KIND_LABEL[item.kind]} · {item.brandName} · {item.briefTitle}
            </span>
            <span className={styles.muted}>{formatDate(item.since)}</span>
          </div>
          <p className={styles.journeyStatusText}>{item.detail}</p>

          {item.kind === 'deliverable' && item.deliverable ? (
            <DeliverableReview
              deliverable={item.deliverable}
              brandId={item.brandId}
              briefId={item.briefId}
              onReviewed={() => dismiss(item)}
            />
          ) : (
            <QuickAction item={item} onDone={() => dismiss(item)} />
          )}
        </div>
      ))}
    </div>
  );
}
