import Link from 'next/link';
import type { SystemHealth } from '@/lib/data/health';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

const HEADLINE = {
  ok: 'Everything is working',
  warning: 'Working, with things to look at',
  error: 'Something needs fixing',
} as const;

/** The one-line health summary on Settings (owners only). */
export default function HealthBar({ health }: { health: SystemHealth }) {
  const failing = health.checks.filter((c) => c.status !== 'ok');
  return (
    <Link href={ROUTES.admin.health} className={styles.healthBar} data-status={health.overall}>
      <span>
        <span className={styles.healthDot} data-status={health.overall} aria-hidden="true" />
        <strong>{HEADLINE[health.overall]}</strong>
        {failing.length > 0 && (
          <span className={styles.muted}> · {failing.map((c) => c.label).slice(0, 3).join(', ')}{failing.length > 3 ? '…' : ''}</span>
        )}
      </span>
      <span className={styles.muted}>Open System health →</span>
    </Link>
  );
}
