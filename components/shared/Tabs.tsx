import Link from 'next/link';
import { cx } from '@/lib/utils';
import styles from './Tabs.module.css';

export interface TabLink {
  label: string;
  href: string;
  active: boolean;
  /** A count beside the label; `hot` highlights it (something waiting). */
  count?: number;
  hot?: boolean;
}

/**
 * Views of one page, each its own address (a path or a ?tab=), so Back,
 * refresh and a shared link all land on the same view. Scrolls sideways on
 * a phone instead of wrapping.
 */
export default function Tabs({ tabs, label, className }: { tabs: TabLink[]; label: string; className?: string }) {
  return (
    <nav className={cx(styles.tabs, className)} aria-label={label}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cx(styles.tab, t.active && styles.active)}
          aria-current={t.active ? 'page' : undefined}
          scroll={false}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className={t.hot ? styles.hot : styles.count}>{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
