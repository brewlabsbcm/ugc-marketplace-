import { WHO_LABEL, type Who } from '@/lib/tracker';
import styles from './admin.module.css';

const ORDER: Who[] = ['done', 'brand', 'creator', 'bcn'];

/** A campaign's creators as one bar, coloured by who each is waiting on
 *  (the same dots as the campaign sheet), with the counts in words. */
export default function WhoBar({ who }: { who: Record<Who, number> }) {
  const total = ORDER.reduce((sum, w) => sum + who[w], 0);
  if (total === 0) return <span className="muted">No creators yet</span>;
  const words = ORDER.filter((w) => who[w] > 0)
    .map((w) => `${who[w]} ${w === 'done' ? 'paid' : WHO_LABEL[w].toLowerCase()}`)
    .join(' · ');
  return (
    <span className={styles.whoBarWrap} title={words}>
      <span className={styles.whoBar} aria-hidden="true">
        {ORDER.map((w) => (who[w] > 0 ? <span key={w} data-who={w} style={{ flexGrow: who[w] }} /> : null))}
      </span>
      <span className={styles.sheetSub}>{words}</span>
    </span>
  );
}
