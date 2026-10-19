import Link from 'next/link';
import Logo from '@/components/shared/Logo';
import { ROUTES } from '@/lib/routes';
import styles from './LandingHeader.module.css';

export default function LandingHeader() {
  return (
    <header className={styles.header}>
      <Link href={ROUTES.home} className={styles.brand} aria-label="Blackcoffee Creator Network, home">
        <Logo height={20} />
      </Link>

      <div className={styles.actions}>
        <Link href={ROUTES.becomeCreator} className={styles.apply}>
          Apply
        </Link>
        <Link href={ROUTES.forBrands} className={styles.login}>
          Work with us
        </Link>
        <Link href={ROUTES.creator.login} className={styles.login}>
          Login
        </Link>
      </div>
    </header>
  );
}
