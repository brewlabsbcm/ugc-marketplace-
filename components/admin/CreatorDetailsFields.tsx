'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { markProductReturned, saveCreatorDetails } from '@/app/actions/tracker';
import type { TrackerFields } from '@/lib/tracker';
import { formatDate, formatINR } from '@/lib/utils';
import styles from './admin.module.css';

/**
 * BCN's own columns for one creator on a campaign, each shown where it
 * belongs: products and the product's return on their Product shipping
 * step (CreatorJourney), the note on its own in the panel. Each saves on
 * its own (saveCreatorDetails takes either).
 */

interface Props {
  briefId: string;
  brandId: string;
  creatorId: string;
  tracking: TrackerFields | null | undefined;
}

/** "3,000" or "₹3000" to 3000; empty to null; anything else to NaN, which
 *  the server rejects with a clear message. */
function wholeNumber(value: string): number | null {
  const cleaned = value.replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  return /^\d+$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

function useSave() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const save = (action: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const outcome = await action();
      setResult(outcome);
      if (outcome.ok) router.refresh();
    });
  const note = result && <span className={result.ok ? styles.authNoteOk : styles.queueError}>{result.message}</span>;
  return { isPending, save, note };
}

interface ProductDraft {
  name: string;
  mrp: string;
  size: string;
  link: string;
}

/** The products sent to this creator: the sheet's Product 1/2, MRP and Size. */
export function ProductsEditor({ briefId, brandId, creatorId, tracking }: Props) {
  const [confirm, confirmDialog] = useConfirm();
  const { isPending, save, note } = useSave();
  const [products, setProducts] = useState<ProductDraft[]>(
    (tracking?.products ?? []).map((p) => ({ name: p.name, mrp: p.mrp != null ? String(p.mrp) : '', size: p.size ?? '', link: p.link ?? '' }))
  );
  const mrps = products.map((p) => wholeNumber(p.mrp)).filter((m): m is number => m !== null && !Number.isNaN(m));
  const total = mrps.length ? mrps.reduce((a, b) => a + b, 0) : null;
  const setProduct = (i: number, patch: Partial<ProductDraft>) =>
    setProducts((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const submit = () =>
    save(() =>
      saveCreatorDetails(briefId, creatorId, brandId, {
        products: products
          .filter((p) => p.name.trim() || p.mrp.trim() || p.size.trim() || p.link.trim())
          .map((p) => ({ name: p.name, mrp: wholeNumber(p.mrp), size: p.size, link: p.link })),
      })
    );

  return (
    <div className={styles.dealForm} style={{ marginTop: '0.9rem' }}>
      {confirmDialog}
      <p className={styles.dealSub}>
        Products{total !== null && <span className={styles.muted}> · total {formatINR(total)}</span>}
      </p>
      {products.map((p, i) => (
        <div key={i} className={styles.productRow}>
          <input className={styles.filterSelect} placeholder="Product" value={p.name} onChange={(e) => setProduct(i, { name: e.target.value })} aria-label={`Product ${i + 1}`} />
          <input className={styles.filterSelect} inputMode="numeric" placeholder="MRP" value={p.mrp} onChange={(e) => setProduct(i, { mrp: e.target.value })} aria-label={`Product ${i + 1} MRP`} />
          <input className={styles.filterSelect} placeholder="Size" value={p.size} onChange={(e) => setProduct(i, { size: e.target.value })} aria-label={`Product ${i + 1} size`} />
          <input className={styles.filterSelect} placeholder="Link (optional)" value={p.link} onChange={(e) => setProduct(i, { link: e.target.value })} aria-label={`Product ${i + 1} link`} />
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => setProducts((list) => list.filter((_, j) => j !== i))}
            aria-label={`Remove product ${i + 1}`}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <span className={styles.ctaGroup}>
        {products.length < 10 && (
          <Button
            variant="ghost"
            size="small"
            onClick={() => setProducts((list) => [...list, { name: '', mrp: '', size: list.at(-1)?.size ?? '', link: '' }])}
          >
            <Plus size={14} aria-hidden="true" /> Add product
          </Button>
        )}
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: 'Save these products?',
                message: 'What this creator is sent, with MRP and size. Only BCN sees this; the creator is not emailed.',
                confirmLabel: 'Save products',
              },
              submit
            )
          }
        >
          {isPending ? 'Saving' : 'Save products'}
        </Button>
        {note}
      </span>
    </div>
  );
}

/** On a brief whose product goes back after the shoot: has it come back? */
export function ProductReturn({ briefId, brandId, creatorId, tracking }: Props) {
  const [confirm, confirmDialog] = useConfirm();
  const { isPending, save, note } = useSave();
  const returnedAt = tracking?.productReturnedAt ?? null;

  return (
    <div className={styles.returnBox}>
      {confirmDialog}
      <span>
        <strong>Product goes back after the shoot.</strong>{' '}
        {returnedAt ? `Returned ${formatDate(returnedAt)}.` : 'Not returned yet.'}
      </span>
      <Button
        variant={returnedAt ? 'ghost' : 'secondary'}
        size="small"
        disabled={isPending}
        onClick={() =>
          confirm(
            returnedAt
              ? { title: 'Mark the product as not returned?', message: 'It shows as still with the creator.', confirmLabel: 'Not returned' }
              : { title: 'Mark the product as returned?', message: 'The product is back with the brand or BCN. The creator is not emailed.', confirmLabel: 'Mark returned' },
            () => save(() => markProductReturned(briefId, creatorId, brandId, !returnedAt))
          )
        }
      >
        {returnedAt ? 'Undo' : 'Mark returned'}
      </Button>
      {note}
    </div>
  );
}

/** BCN's own note on this creator, the sheet's "Remarks". */
export function NoteField({ briefId, brandId, creatorId, tracking }: Props) {
  const { isPending, save, note } = useSave();
  const [text, setText] = useState(tracking?.note ?? '');

  return (
    <div className={styles.actions} style={{ alignItems: 'center' }}>
      <input
        className={styles.filterSelect}
        style={{ flex: 1 }}
        placeholder="Note only BCN sees, e.g. didn't pick up, call again Monday"
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Note about this creator"
      />
      <Button
        variant="ghost"
        size="small"
        disabled={isPending || text === (tracking?.note ?? '')}
        onClick={() => save(() => saveCreatorDetails(briefId, creatorId, brandId, { note: text }))}
      >
        {isPending ? 'Saving' : 'Save note'}
      </Button>
      {note}
    </div>
  );
}
