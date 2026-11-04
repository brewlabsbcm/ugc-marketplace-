import type { SocialPlatform } from '@/lib/types';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';

/** Instagram opens straight to the profile — it's the platform every
 *  creator is asked for and the one BCN actually clicks through during
 *  review. When it's missing (or blank), the first portfolio/sample link
 *  stands in for it instead, so there's still something to click through
 *  to rather than a dead end. */
export default function SocialHandleList({
  profiles,
  sampleLinks = [],
}: {
  profiles: { platform: SocialPlatform; handle: string }[];
  sampleLinks?: string[];
}) {
  const hasInstagram = profiles.some((p) => p.platform === 'instagram');

  if (profiles.length === 0 && sampleLinks.length === 0) return <>None</>;

  return (
    <>
      {profiles.map((p, i) => (
        <span key={`${p.platform}-${p.handle}`}>
          {i > 0 && ' · '}
          {p.platform === 'instagram' ? (
            <>
              {p.platform}:{' '}
              <a
                href={`https://instagram.com/${p.handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                {p.handle}
              </a>
            </>
          ) : (
            `${p.platform}: ${p.handle}`
          )}
        </span>
      ))}
      {!hasInstagram && sampleLinks.length > 0 && (
        <span>
          {profiles.length > 0 && ' · '}
          portfolio:{' '}
          <a href={safeHref(sampleLinks[0])} target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
            link
          </a>
        </span>
      )}
    </>
  );
}
