import { cx } from '@/lib/utils';
import styles from './Logo.module.css';

/**
 * Text wordmark for Blackcoffee Creator Network — replaces the image logo
 * (public/media/brand/bcm-logo.png, blackcoffee.media's own "blackcoffee."
 * mark) since that image only ever said "blackcoffee.", not the platform's
 * actual name. `height` is kept as the sizing prop every call site already
 * passes (header, auth pages, dashboard sidebars, legal pages); it now
 * scales the wordmark's font-size instead of an <img> height.
 */
export default function Logo({ className, height = 22 }: { className?: string; height?: number }) {
  return (
    <span className={cx(styles.wordmark, className)} style={{ fontSize: height * 0.72 }}>
      blackcoffee<span className={styles.dot}>.</span>
      <span className={styles.sub}>creator network</span>
    </span>
  );
}
