import type { ReactNode } from 'react';
import { AlertTriangle, Compass, WifiOff, type LucideIcon } from 'lucide-react';
import styles from './ErrorState.module.css';

const ICONS: Record<'error' | 'not-found' | 'offline', LucideIcon> = {
  error: AlertTriangle,
  'not-found': Compass,
  offline: WifiOff,
};

/**
 * What a page shows instead of its content when it can't show it: a page
 * that doesn't exist, one that failed to load, or no connection. Always
 * says what happened, whether anything was lost, and what to do next.
 */
export default function ErrorState({
  kind = 'error',
  eyebrow,
  title,
  children,
  actions,
  reference,
}: {
  kind?: 'error' | 'not-found' | 'offline';
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** A code the team can look up in System health. */
  reference?: string;
}) {
  const Icon = ICONS[kind];
  return (
    <section className={styles.state} role={kind === 'not-found' ? undefined : 'alert'}>
      <span className={styles.icon} aria-hidden="true">
        <Icon size={22} strokeWidth={1.8} />
      </span>
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <h1 className={styles.title}>{title}</h1>
      {children && <div className={styles.body}>{children}</div>}
      {actions && <div className={styles.actions}>{actions}</div>}
      {reference && (
        <p className={styles.reference}>
          Reference <code>{reference}</code>
        </p>
      )}
    </section>
  );
}
