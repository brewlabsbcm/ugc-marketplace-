import { ArrowRight, Check } from '@/components/ui/icons';
import { cx } from '@/lib/utils';
import styles from './ChecklistRow.module.css';

export type ChecklistState = 'done' | 'current' | 'pending';

export interface ChecklistStep {
  label: string;
  state: ChecklistState;
}

const STATE_LABEL: Record<ChecklistState, string> = { done: 'done', current: 'now', pending: 'to come' };

/** A compact row of short steps, each marked done, now or to come, for
 *  when a full timeline is more than the view needs. The caller decides
 *  what each step means. */
export default function ChecklistRow({ steps }: { steps: ChecklistStep[] }) {
  return (
    <ol className={styles.row} aria-label="Progress">
      {steps.map((step) => (
        <li key={step.label} className={cx(styles.step, styles[step.state])}>
          {step.label}
          {step.state === 'done' && <Check size={13} strokeWidth={2.4} aria-hidden="true" />}
          {step.state === 'current' && <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />}
          <span className={styles.srOnly}>, {STATE_LABEL[step.state]}</span>
        </li>
      ))}
    </ol>
  );
}
