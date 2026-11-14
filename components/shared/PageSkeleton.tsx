import styles from './PageSkeleton.module.css';

/**
 * Shown the moment a portal link is clicked, while the next page loads, so
 * every click answers straight away. Shapes only: a title, a line, a row
 * of cards and a list, which is roughly every portal page.
 */
export default function PageSkeleton({ cards = 3, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className={styles.wrap} aria-busy="true" aria-live="polite">
      <span className={styles.srOnly}>Loading</span>
      <div className={`${styles.block} ${styles.title}`} />
      <div className={`${styles.block} ${styles.sub}`} />
      {cards > 0 && (
        <div className={styles.cards}>
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className={`${styles.block} ${styles.card}`} />
          ))}
        </div>
      )}
      <div className={styles.rows}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={`${styles.block} ${styles.row}`} />
        ))}
      </div>
    </div>
  );
}
