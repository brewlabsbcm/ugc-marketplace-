import styles from './HowItWorks.module.css';

/** A numbered row of the few steps a portal runs on, for someone who has
 *  not started yet. The caller decides when to show it (only while the
 *  person has nothing in progress), so it never needs dismissing. */
export default function HowItWorks({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <section className={styles.how} aria-labelledby="how-it-works-title">
      <h2 id="how-it-works-title" className={styles.eyebrow}>
        How it works
      </h2>
      <ol className={styles.steps}>
        {steps.map((step, i) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
            <p className={styles.title}>{step.title}</p>
            <p className={styles.text}>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
