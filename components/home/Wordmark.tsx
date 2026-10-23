import Image from 'next/image';
import styles from './LandingHeader.module.css';

/**
 * The Blackcoffee Media logo, as used on blackcoffee.media's own header
 * (their "Dark BG" version — white "black"/"Media", gold "coffee").
 * bcm-logo.png is byte-identical to their file; bcm-logo-trimmed.png is
 * that same image cropped to the artwork's edges (theirs carries ~12%
 * empty transparent padding per side, which indented the logo past the
 * page gutter). Rendered by both the landing header and the hero loader
 * at the same spot and size, so the loader's brand word flies into an
 * identical shape. Decorative here: the header link carries the name.
 */
export default function Wordmark() {
  return (
    <Image
      src="/media/brand/bcm-logo-trimmed.png"
      alt=""
      width={593}
      height={56}
      priority
      className={styles.wordmark}
    />
  );
}
