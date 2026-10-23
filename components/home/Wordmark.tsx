import { cx } from '@/lib/utils';
import styles from './Wordmark.module.css';

/**
 * The blackcoffee network logo. bcn-wordmark.png is an alpha mask cut from
 * the brand's own artwork, so one file serves both themes: the mask gives
 * the letterforms, a hard-stop gradient paints "blackcoffee" in the page's
 * ink and "network" in the logo orange.
 *
 * Decorative: whatever wraps it (the header's home link) carries the name.
 * `header` is sized by --lp-logo-h, which the hero loader shares so its
 * brand word flies into an identical shape; `fill` spans its container.
 */
export default function Wordmark({ size = 'header' }: { size?: 'header' | 'fill' }) {
  return <span className={cx(styles.wordmark, size === 'fill' && styles.fill)} aria-hidden="true" />;
}
