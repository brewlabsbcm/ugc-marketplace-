import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import Wordmark from './Wordmark';
import { CONTACT_EMAIL, CONTACT_PHONE } from './LandingContact';
import landing from './landing.module.css';
import styles from './LandingFooter.module.css';

export default function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={landing.shell}>
        <div className={styles.grid}>
          <p className={styles.about}>
            A managed UGC creator network by Blackcoffee Media. Vetted creators, run end to end, for brands across
            India.
          </p>

          <nav className={styles.col} aria-label="For brands">
            <span className={styles.colTitle}>Brands</span>
            <a href="#contact">Start a campaign</a>
            <Link href={ROUTES.login}>Brand log in</Link>
          </nav>

          <nav className={styles.col} aria-label="For creators">
            <span className={styles.colTitle}>Creators</span>
            <Link href={ROUTES.becomeCreator}>Apply to join</Link>
            <Link href={ROUTES.login}>Creator log in</Link>
          </nav>

          <div className={styles.col}>
            <span className={styles.colTitle}>Contact</span>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <a href={CONTACT_PHONE.href}>{CONTACT_PHONE.display}</a>
            <span className={styles.plain}>Mumbai and Vadodara</span>
          </div>
        </div>

        <div className={styles.mark}>
          <Wordmark size="fill" />
        </div>

        <div className={styles.base}>
          <span>&copy; {new Date().getFullYear()} Blackcoffee Media LLP</span>
          <span className={styles.legal}>
            <a href="https://blackcoffee.media/" target="_blank" rel="noopener noreferrer">
              blackcoffee.media
            </a>
            <Link href={ROUTES.privacy}>Privacy</Link>
            <Link href={ROUTES.terms}>Terms</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
