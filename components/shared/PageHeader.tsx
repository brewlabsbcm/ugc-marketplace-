import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from '@/components/ui/icons';
import styles from './PageHeader.module.css';

/**
 * The top of every portal page: an optional way back, the title, one line
 * on what the page is for, and the page's main actions on the right.
 */
export default function PageHeader({
  title,
  sub,
  back,
  actions,
}: {
  title: string;
  sub?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className={styles.head}>
      {back && (
        <Link href={back.href} className={styles.back}>
          <ArrowLeft size={15} aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className={styles.row}>
        <div className={styles.text}>
          <h1 className={styles.title}>{title}</h1>
          {sub && <p className={styles.sub}>{sub}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
