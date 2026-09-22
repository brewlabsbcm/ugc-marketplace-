import Link from 'next/link';
import Logo from '@/components/shared/Logo';
import { ROUTES } from '@/lib/routes';
import { useClock } from './useClock';
import styles from './LandingHeader.module.css';

export default function LandingHeader() {
  const time = useClock();

  return (
    <header className={styles.header}>
      <Link href={ROUTES.home} className={styles.brand} aria-label="blackcoffee UGC, home">
        <Logo height={20} />
        <sup className={styles.sup}>UGC</sup>
      </Link>

      <span className={styles.clock}>{time ? `Vadodara ${time} IST` : ''}</span>

      <div className={styles.actions}>
        <Link href={ROUTES.creator.login} className={styles.login}>
          Login
        </Link>
        <Link href={ROUTES.becomeCreator} className={styles.apply}>
          Apply
        </Link>
      </div>
    </header>
  );
}
