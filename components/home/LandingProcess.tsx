'use client';

import { useRevealGroup } from '@/lib/animation/useReveal';
import { cx } from '@/lib/utils';
import landing from './landing.module.css';
import styles from './LandingProcess.module.css';

/** The brand's side of the real journey every brief runs (shortlist,
 *  agreement, script, shipping, video review with brand approval, payment),
 *  told in the brand's terms. Numbered because it is a sequence. */
const STEPS = [
  {
    title: 'Brief',
    text: 'Tell us the product, the audience and the deadline. A short form or a call is enough.',
  },
  {
    title: 'Cast',
    text: 'We shortlist creators from our roster by category, language and format. You see who is on it before anyone shoots.',
  },
  {
    title: 'Script and ship',
    text: 'We write the script, sign each creator to an agreement and ship your product to their door.',
  },
  {
    title: 'Review',
    text: 'We check every video before it reaches you. Approve it, or send it back with a note.',
  },
  {
    title: 'Deliver',
    text: 'Final files with usage rights, and every creator paid by us. You never chase an invoice.',
  },
];

export default function LandingProcess() {
  const listRef = useRevealGroup<HTMLOListElement>();

  return (
    <section id="process" className={landing.section} aria-labelledby="process-title">
      <div className={landing.shell}>
        <div className={styles.head}>
          <h2 id="process-title" className={landing.title}>
            How a campaign runs
          </h2>
          <p className={landing.lede}>You approve at the stages that matter. Everything in between is on us.</p>
        </div>

        <ol ref={listRef} className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={cx('reveal', styles.step)}>
              <span className={styles.number} aria-hidden="true">
                {i + 1}
              </span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepText}>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
