import Link from 'next/link';
import { ArrowRight } from '@/components/ui/icons';
import StatusPill from '@/components/shared/StatusPill';
import type { JourneyStep, Party } from '@/lib/health/journeys';
import { cx } from '@/lib/utils';
import styles from './JourneyBoard.module.css';

const TONE = { ok: 'success', warning: 'warning', error: 'danger' } as const;
const LABEL = { ok: 'On time', warning: 'Late', error: 'Stuck' } as const;

const LANES: { from: Party; to: Party; title: string }[] = [
  { from: 'Creator', to: 'BCN', title: 'Creators waiting on BCN' },
  { from: 'Brand', to: 'BCN', title: 'Brands waiting on BCN' },
  { from: 'BCN', to: 'Brand', title: 'BCN waiting on brands' },
  { from: 'BCN', to: 'Creator', title: 'Between BCN and creators' },
];

function age(at: string | null): string {
  if (!at) return '';
  const days = Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000);
  if (days < 1) return 'today';
  return days === 1 ? '1 day' : `${days} days`;
}

/**
 * Every hand-off between creators, brands and BCN, grouped by who is
 * waiting on whom. Each row: how many are waiting, how long the oldest has
 * waited, and whether that is within the step's limit.
 */
export default function JourneyBoard({ steps }: { steps: JourneyStep[] }) {
  return (
    <div className={styles.board}>
      {LANES.map((lane) => {
        const laneSteps = steps.filter((s) => s.from === lane.from && s.to === lane.to);
        if (laneSteps.length === 0) return null;
        return (
          <section key={lane.title} className={styles.lane} aria-label={lane.title}>
            <h3 className={styles.laneTitle}>
              {lane.from} <ArrowRight size={14} aria-hidden="true" /> {lane.to}
              <span className={styles.laneSub}>{lane.title}</span>
            </h3>
            <ul className={styles.steps}>
              {laneSteps.map((s) => (
                <li key={s.key} className={cx(styles.step, s.status !== 'ok' && styles.stepAlert)}>
                  <div className={styles.stepMain}>
                    <Link href={s.href} className={styles.stepLabel}>
                      {s.label}
                    </Link>
                    <p className={styles.stepDetail}>{s.unavailable ?? s.detail}</p>
                  </div>
                  <div className={styles.stepNumbers}>
                    <span className={styles.count}>{s.count}</span>
                    <span className={styles.oldest}>
                      {s.count > 0 && s.oldestAt ? `oldest ${age(s.oldestAt)}` : s.count > 0 ? '' : 'none waiting'}
                      {s.limitDays > 0 && s.count > 0 ? ` · limit ${s.limitDays} d` : ''}
                    </span>
                  </div>
                  <StatusPill status={s.status} tone={TONE[s.status]} label={s.unavailable ? 'Not on' : LABEL[s.status]} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
