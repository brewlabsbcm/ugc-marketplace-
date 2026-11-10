import Link from 'next/link';
import styles from './admin.module.css';

export interface SectionTab {
  label: string;
  href: string;
  active: boolean;
  /** A count beside the label; `hot` highlights it (something waiting). */
  count?: number;
  hot?: boolean;
}

/** The two or three views of one sidebar section, each its own page: Briefs
 *  (Requests, Active) and Brands (Active, Leads). */
export default function SectionTabs({ tabs, label }: { tabs: SectionTab[]; label: string }) {
  return (
    <div className={styles.tabGroup} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          role="tab"
          aria-selected={t.active}
          className={styles.tab}
          data-active={t.active}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && (
            <span className={t.hot ? styles.tabBadge : styles.tabCount}>{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
