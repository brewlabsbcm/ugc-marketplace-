import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from '@/components/shared/glyphs';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import { ROUTES } from '@/lib/routes';
import { loadReels } from '@/components/home/hero3d/loadReels';
import { cx } from '@/lib/utils';
import styles from './AuthPageShell.module.css';

export type AuthAudience = 'everyone' | 'creator' | 'brand';

/** What each side gets, in the landing page's own words. */
const PITCH: Record<AuthAudience, { eyebrow: string; heading: string; points: string[] }> = {
  everyone: {
    eyebrow: 'blackcoffee network',
    heading: 'Every campaign, in one place.',
    points: [],
  },
  creator: {
    eyebrow: 'For creators',
    heading: 'Paid work from real brands.',
    points: [
      'Free to join. A person reviews every application, usually within 48 hours.',
      'BCN brings the brief, the script and the product. You shoot.',
      'Paid within 15 days of your invoice.',
    ],
  },
  brand: {
    eyebrow: 'For brands',
    heading: 'UGC without the chasing.',
    points: [
      'Tell us the product, the audience and the deadline.',
      'We shortlist creators from our roster and you see who is on it.',
      'Final files with usage rights, and every creator paid by us.',
    ],
  },
};

/**
 * Every sign-in and sign-up page: log in, forgot and reset password, first
 * password, brand sign-up and the creator application. The landing theme
 * (palette, wordmark, light/dark switch), with what the person gets on the
 * left and the form on the right; on a phone the pitch shrinks to one line
 * above the form.
 */
export default function AuthPageShell({
  title,
  sub,
  footer,
  audience = 'everyone',
  wide,
  notice,
  children,
}: {
  title: string;
  sub?: ReactNode;
  footer?: ReactNode;
  audience?: AuthAudience;
  /** The creator application: a wider form column. */
  wide?: boolean;
  /** A message above the form (a reason for landing here). */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const pitch = PITCH[audience];
  // Stills of real work made on BCN, in three columns that drift (public/media/reels).
  const posters = loadReels().flatMap((r) => (r.poster ? [r.poster] : []));
  const columns = posters.length >= 6 ? [0, 1, 2].map((c) => posters.filter((_, i) => i % 3 === c)) : [];
  return (
    <LandingRoot>
      <div className={styles.page}>
        <header className={styles.top}>
          <Link href={ROUTES.home} className={styles.brand} aria-label="blackcoffee network, home">
            <Wordmark />
          </Link>
          <div className={styles.topRight}>
            <Link href={ROUTES.home} className={styles.back}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to site</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <div className={cx(styles.body, wide && styles.bodyWide)}>
          <aside className={cx(styles.pitch, columns.length > 0 && styles.pitchWall)} aria-label={pitch.eyebrow}>
            {columns.length > 0 && (
              <div className={styles.wall} aria-hidden="true">
                {columns.map((col, c) => (
                  <div key={c} className={styles.wallCol} data-col={c}>
                    {[...col, ...col].map((src, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- decorative stills, already compressed
                      <img key={`${src}-${i}`} src={src} alt="" loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
                    ))}
                  </div>
                ))}
              </div>
            )}
            <p className={styles.eyebrow}>{pitch.eyebrow}</p>
            <p className={styles.pitchHeading}>{pitch.heading}</p>
            {pitch.points.length > 0 && (
            <ul className={styles.points}>
              {pitch.points.map((point) => (
                <li key={point}>
                  <span className={styles.tick} aria-hidden="true">
                    <Check size={13} strokeWidth={2.6} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
            )}
          </aside>

          <main className={styles.main}>
            <div className={styles.formCol}>
              <h1 className={styles.title}>{title}</h1>
              {sub && <p className={styles.sub}>{sub}</p>}
              {notice}
              {children}
              {footer && <div className={styles.foot}>{footer}</div>}
            </div>
          </main>
        </div>
      </div>
    </LandingRoot>
  );
}
