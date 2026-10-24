import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from './LandingSteps.module.css';

export type StepItem = { title: string; say: string };

const CREATOR_STEPS: StepItem[] = [
  { title: 'You apply', say: 'Your handle, portfolio or links to your best work.' },
  { title: 'You go on the roster', say: 'Open briefs land here first — you decide which to chase.' },
  { title: 'A brief that fits lands', say: 'Only when the category, language and format are already yours' },
  { title: 'You shoot, we hold the client', say: 'Scope, revisions and rights fixed before the camera comes out.' },
  { title: "You're paid in fifteen days", say: 'You invoice us, not the brand.' },
];

/**
 * A numbered list of big rows, each a link: title left, a short mono note
 * right. Restored from the previous landing page as the creator's
 * "Application to payout" (the default, every row a way into the
 * application); the Brand view's services use it too, linking to the
 * contact form. A `#` href stays a plain anchor so Lenis glides to it.
 */
export default function LandingSteps({
  eyebrow = 'Application to payout',
  items = CREATOR_STEPS,
  href = ROUTES.becomeCreator,
}: {
  eyebrow?: string;
  items?: StepItem[];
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
              <span className={styles.say}>{item.say}</span>
            </>
          );
          return (
            <li key={item.title}>
              {href.startsWith('#') ? (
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
