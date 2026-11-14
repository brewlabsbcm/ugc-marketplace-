import Link from 'next/link';
import styles from './Pager.module.css';

/**
 * "1–10 of 34", Prev, page numbers, Next. Each page is its own address
 * (?page=), so Back and a shared link land on the same page. `href` builds
 * the address for a page from the current filters.
 */
export default function Pager({ total, page, perPage, href }: { total: number; page: number; perPage: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (total <= perPage) return total ? <p className={styles.count}>{total} in all</p> : null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);

  return (
    <nav className={styles.pager} aria-label="Pages">
      <span className={styles.count}>
        {from}–{to} of {total}
      </span>
      <div className={styles.buttons}>
        {page > 1 ? (
          <Link href={href(page - 1)} className={styles.btn} scroll={false}>
            Prev
          </Link>
        ) : (
          <span className={styles.off}>Prev</span>
        )}
        {numbers.map((n, i) => (
          <span key={n} className={styles.nums}>
            {i > 0 && n - numbers[i - 1] > 1 && <span className={styles.gap}>…</span>}
            <Link href={href(n)} className={n === page ? styles.current : styles.btn} aria-current={n === page ? 'page' : undefined} scroll={false}>
              {n}
            </Link>
          </span>
        ))}
        {page < pages ? (
          <Link href={href(page + 1)} className={styles.btn} scroll={false}>
            Next
          </Link>
        ) : (
          <span className={styles.off}>Next</span>
        )}
      </div>
    </nav>
  );
}
