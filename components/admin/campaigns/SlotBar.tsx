import { cx } from '@/lib/utils';
import type { BriefView } from '@/lib/data/campaigns';
import type { Slots } from '@/lib/slots';
import styles from './campaigns.module.css';

/** One box per creator the brief asks for: who holds it, or that it is open. `adding` are the names being added now. */
export default function SlotBar({ view, adding = [], restOpen }: { view: BriefView; adding?: string[]; restOpen: boolean }) {
  const first = (name: string) => name.split(' ')[0];
  const boxes: { key: string; name: string; label: string; tone: string }[] = [
    ...view.deals.filter((d) => d.state === 'accepted' && !d.dropped).map((d) => ({ key: d.creator.id, name: first(d.creator.name), label: 'Agreed', tone: styles.slotAgreed })),
    ...view.deals.filter((d) => (d.state === 'offered' || d.state === 'countered') && !d.dropped).map((d) => ({ key: d.creator.id, name: first(d.creator.name), label: d.state === 'countered' ? 'Asked for a different fee' : 'Offer sent', tone: styles.slotOffer })),
    ...view.reviews.filter((r) => r.status !== 'changes_requested' && !view.deals.some((d) => d.creator.id === r.creator.id)).map((r) => ({ key: r.creator.id, name: first(r.creator.name), label: r.status === 'approved' ? 'Brand approved' : 'With the brand', tone: styles.slotOffer })),
    ...adding.map((name, i) => ({ key: `new-${i}`, name: first(name), label: 'Adding', tone: styles.slotNew })),
  ];
  const empty = Math.max(0, (view.slots.needed ?? 0) - boxes.length);
  if (!boxes.length && !empty) return null;
  return (
    <ul className={styles.slots}>
      {boxes.map((b) => (
        <li key={b.key} className={cx(styles.slot, b.tone)}>
          <b>{b.name}</b>
          <span>{b.label}</span>
        </li>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <li key={`e${i}`} className={styles.slot}>
          <span>{restOpen ? 'Open to apply' : 'Empty'}</span>
        </li>
      ))}
    </ul>
  );
}

/** The same, as a thin meter for a table row. */
export function SlotMeter({ slots }: { slots: Slots }) {
  if (!slots.needed) return null;
  return (
    <span className={styles.slotMeter} aria-hidden="true">
      {Array.from({ length: Math.max(slots.needed, slots.agreed) }, (_, i) => (
        <i key={i} className={i < slots.agreed ? styles.slotAgreed : i < slots.agreed + slots.offered + slots.withBrand ? styles.slotOffer : undefined} />
      ))}
    </span>
  );
}
