/**
 * The real blackcoffee. Media wordmark, sourced from blackcoffee.media's
 * own site (public/media/brand/bcm-logo.png — the "Dark BG" export, built
 * for exactly the near-black canvas this app already uses everywhere).
 * Replaces the old CSS-styled "blackcoffee." text approximation used in
 * the landing header, auth pages, the pending stage, and every dashboard
 * sidebar — see the 2026-09-21 entry in DECISIONS.md.
 */
export default function Logo({ className, height = 22 }: { className?: string; height?: number }) {
  return (
    <img
      src="/media/brand/bcm-logo.png"
      alt="blackcoffee Media"
      className={className}
      style={{ height, width: 'auto' }}
    />
  );
}
