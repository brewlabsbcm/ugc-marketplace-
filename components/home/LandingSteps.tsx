import Link from 'next/link';
import styles from './LandingSteps.module.css';

export type StepItem = { title: string; say?: string };

const CREATOR_STEPS: StepItem[] = [
  { title: 'You apply' },
  { title: 'You go on the roster' },
  { title: 'A brief that fits lands' },
  { title: 'You shoot, we hold the client' },
  { title: "You're paid in fifteen days" },
];

/**
 * A numbered list of big rows: title left, an optional short mono note
 * right. The creator's "Application to payout" (the default) is titles
 * only and not clickable. The Brand view's services pass notes and
 * `href="#contact"`, so each row links to the contact form; a `#` href
 * stays a plain anchor so Lenis glides to it.
 */
export default function LandingSteps({
  eyebrow = 'Application to payout',
  items = CREATOR_STEPS,
  href,
}: {
  eyebrow?: string;
  items?: StepItem[];
  /** Where every row links. Leave out for plain, unclickable rows. */
  href?: string;
}) {
  return (
    <div className={styles.steps}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <ol className={styles.list}>
        {items.map((item, i) => {
          const content = (
            <>
              <span className={styles.k}>{String(i + 1).padStart(2, '0')}</span>
              <h3 className={styles.title}>{item.title}</h3>
              {item.say && <span className={styles.say}>{item.say}</span>}
            </>
          );
          return (
            <li key={item.title}>
              {!href ? (
                <div className={`${styles.row} ${styles.plain}`}>{content}</div>
              ) : href.startsWith('#') ? (
                <a href={href} className={styles.row}>
                  {content}
                </a>
              ) : (
                <Link href={href} className={styles.row}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
