import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from './LandingMarquee.module.css';

export default function LandingMarquee() {
  return (
    <Link href={ROUTES.becomeCreator} className={styles.mq} data-cur="Apply" aria-label="Apply to the roster">
      <div className={styles.track}>
        {Array.from({ length: 8 }, (_, i) => (
          <em key={i}>
            Apply to the roster
            <i />
          </em>
        ))}
      </div>
    </Link>
  );
}
