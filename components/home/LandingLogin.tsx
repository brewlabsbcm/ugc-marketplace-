import Link from 'next/link';
import UnifiedLoginForm from '@/components/shared/UnifiedLoginForm';
import { ROUTES } from '@/lib/routes';
import LandingRoot from './LandingRoot';
import ThemeToggle from './ThemeToggle';
import Wordmark from './Wordmark';
import landing from './landing.module.css';
import styles from './LandingLogin.module.css';

/**
 * The one login page (/login), dressed as the landing page: same theme
 * root and switch, same wordmark bar, the heading in the hero's type and
 * the form on the hero frame's warm panel.
 */
export default function LandingLogin() {
  return (
    <LandingRoot>
      <div className={styles.page}>
        <header className={styles.bar}>
          <div className={`${landing.shell} ${styles.barInner}`}>
            <Link href={ROUTES.home} className={styles.logo} aria-label="blackcoffee network, home">
              <Wordmark />
            </Link>
            <div className={styles.barRight}>
              <Link href={ROUTES.home} className={styles.back}>
                <span aria-hidden="true">←</span> Back to site
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className={`${landing.shell} ${styles.main}`}>
          <div className={styles.intro}>
            <h1 className={styles.title}>
              <span className={styles.line}>Welcome</span>
              <span className={`${styles.line} ${styles.accent}`}>back.</span>
            </h1>
          </div>

          <div className={styles.panel}>
            <div className={styles.card}>
              <UnifiedLoginForm />
              <p className={styles.foot}>
                Not on the network yet? <Link href={ROUTES.becomeCreator}>Apply as a creator</Link> or{' '}
                <Link href={ROUTES.brand.signup}>sign up as a brand</Link>.
              </p>
            </div>
          </div>
        </main>
      </div>
    </LandingRoot>
  );
}
