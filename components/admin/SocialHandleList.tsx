import type { SocialPlatform } from '@/lib/types';
import styles from './admin.module.css';

/** Instagram opens straight to the profile — it's the platform every
 *  creator has and the one BCM actually clicks through during review. */
export default function SocialHandleList({
  profiles,
}: {
  profiles: { platform: SocialPlatform; handle: string }[];
}) {
  if (profiles.length === 0) return <>None</>;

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
    </>
  );
}
