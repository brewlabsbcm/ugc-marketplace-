import { cx } from '@/lib/utils';
import styles from './StepTracker.module.css';

export type StepState = 'done' | 'current' | 'pending' | 'rejected' | 'locked';

export interface Step {
  label: string;
  state: StepState;
}

/**
 * Purely presentational — draws whatever steps/states it's given. Mapping a
 * real deliverable's status/revision onto step states is the caller's job
 * (see CreatorJourney), so this stays reusable for any future step-based
 * flow without carrying deliverable-specific logic.
 */
export default function StepTracker({ steps }: { steps: Step[] }) {
  return (
    <ol className={styles.tracker}>
      {steps.map((step, i) => (
        <li key={step.label} className={cx(styles.step, styles[step.state])}>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.label}>{step.label}</span>
          {i < steps.length - 1 && <span className={styles.connector} aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}
