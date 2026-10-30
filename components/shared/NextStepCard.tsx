import Button from './Button';
import { cx } from '@/lib/utils';
import type { NextStep } from '@/lib/nextStep';
import styles from './NextStepCard.module.css';

/**
 * The one thing to do next, at the top of a portal home: a title, one
 * sentence, and at most one button. Stronger when the move is the
 * reader's (`needsYou`), quiet when they are waiting on BCN. The step
 * itself comes from lib/nextStep.ts.
 */
export default function NextStepCard({
  step,
  context,
  action,
}: {
  step: NextStep;
  /** Which campaign or brief the step is about, shown above the title. */
  context?: string;
  action?: { label: string; href: string };
}) {
  return (
    <section className={cx(styles.card, step.needsYou && styles.needsYou)} aria-labelledby="next-step-title">
      <p className={styles.eyebrow}>{step.needsYou ? 'Your next step' : 'Where things stand'}</p>
      {context && <p className={styles.context}>{context}</p>}
      <h2 id="next-step-title" className={styles.title}>
        {step.title}
      </h2>
      <p className={styles.detail}>{step.detail}</p>
      {action && (
        <div className={styles.action}>
          <Button variant={step.needsYou ? 'primary' : 'secondary'} href={action.href} arrow>
            {action.label}
          </Button>
        </div>
      )}
    </section>
  );
}
