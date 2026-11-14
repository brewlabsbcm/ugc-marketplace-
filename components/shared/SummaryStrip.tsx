import { cx } from '@/lib/utils';
import styles from './SummaryStrip.module.css';

/** A row of four or so labelled numbers at the top of a page: the
 *  summary before the detail. `hot` marks one that needs the reader. */
export default function SummaryStrip({ items }: { items: { label: string; value: string; hot?: boolean }[] }) {
  return (
    <dl className={styles.strip}>
      {items.map((item) => (
        <div key={item.label} className={cx(styles.item, item.hot && styles.hot)}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.value}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
