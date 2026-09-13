import { cx } from '@/lib/utils';
import styles from './ChecklistRow.module.css';

export type ChecklistState = 'done' | 'current' | 'pending';

export interface ChecklistStep {
  label: string;
  state: ChecklistState;
}

const MARK: Record<ChecklistState, string> = { done: '✓', current: '→', pending: '' };

/** A compact, at-a-glance row of short steps — e.g. "Brand Approved ✓
 *  Commercial ✓ MOU ✓ ... Video →" — for when a full StepTracker/timeline
 *  is more detail than the default view needs. Purely presentational, same
 *  spirit as StepTracker: the caller decides what each step means. */
export default function ChecklistRow({ steps }: { steps: ChecklistStep[] }) {
  return (
    <div className={styles.row}>
      {steps.map((step) => (
        <span key={step.label} className={cx(styles.step, styles[step.state])}>
          {step.label}
          {MARK[step.state] && ` ${MARK[step.state]}`}
        </span>
      ))}
    </div>
  );
}
