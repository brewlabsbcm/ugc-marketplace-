import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { CONTACT_EMAIL, CONTACT_PHONE } from './LandingContact';
import { ViewLink } from './landingView';
import landing from './landing.module.css';
import styles from './LandingFooter.module.css';

/** Each letter jitters on hover, staggered by its index. */
function ShakeLetters({ text }: { text: string }) {
  return (
    <span className={styles.shake}>
      {Array.from(text).map((char, i) =>
        char === ' ' ? (
          ' '
        ) : (
          <span key={i} className={styles.letter} style={{ '--i': i } as CSSProperties}>
            {char}
          </span>
        )
      )}
    </span>
  );
}

/** The previous landing page's footer, on the current theme: the email
 *  large, then two short columns and a mono base row. */
export default function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={landing.shell}>
        <div className={styles.fgrid}>
          <div className={styles.fmain}>
            <span className={styles.mono}>Ready when you are</span>
            <br />
            <a className={styles.big} href={`mailto:${CONTACT_EMAIL}`}>
              <ShakeLetters text={CONTACT_EMAIL} />
            </a>
            <p className={styles.tagline}>We bring the brands, the brief and the money. You bring the camera.</p>
          </div>

          <div className={styles.fcol}>
            <span className={styles.colLabel}>Get started</span>
            <Link href={ROUTES.becomeCreator}>Apply to the roster</Link>
            <ViewLink view="brand" anchor="contact">
              Start a campaign
            </ViewLink>
          </div>

          <div className={styles.fcol}>
            <span className={styles.colLabel}>Find us</span>
            <a href={CONTACT_PHONE.href}>{CONTACT_PHONE.display}</a>
            <a href="https://blackcoffee.media/" target="_blank" rel="noopener noreferrer">
              blackcoffee.media
            </a>
          </div>
        </div>
        <div className={styles.fbase}>
          <span>&copy; {new Date().getFullYear()} Blackcoffee Media LLP</span>
          <span className={styles.legal}>
            <Link href={ROUTES.privacy}>Privacy</Link>
            <Link href={ROUTES.terms}>Terms</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
