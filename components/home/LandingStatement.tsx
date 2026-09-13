import { cx } from '@/lib/utils';
import styles from './LandingStatement.module.css';

const STATEMENT =
  'You make the video. We find the brand, write the scope, argue about the rate, chase the client and pay you in fifteen days.';

/**
 * Static now — this used to light up word by word via a per-frame
 * getBoundingClientRect() scroll loop. Already scoped to only run near the
 * viewport, but the page still felt laggy with it running at all, so it's
 * gone rather than throttled further. The last four words keep their accent
 * color; nothing here runs on every frame anymore.
 */
export default function LandingStatement() {
  const words = STATEMENT.split(' ');
  const highlightFrom = words.length - 4;

  return (
    <section className={styles.statement}>
      <p>
        {words.map((word, i) => (
          <span key={i} className={cx(styles.word, styles.lit, i >= highlightFrom && styles.accent)}>
            {word}{' '}
          </span>
        ))}
      </p>
    </section>
  );
}
