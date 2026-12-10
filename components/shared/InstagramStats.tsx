import { BadgeCheck } from '@/components/ui/icons';
import type { InstagramSummary } from '@/lib/data/instagram';
import { formatFollowers } from '@/lib/sampleLinks';
import { formatDate } from '@/lib/utils';
import styles from './InstagramStats.module.css';

const pct = (n: number | null) => (n === null ? null : `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`);

/** The top few entries of one audience breakdown, as "Mumbai 22%". */
function top(entries: Record<string, number> | undefined, count: number): string | null {
  if (!entries) return null;
  const list = Object.entries(entries)
    .slice(0, count)
    .map(([k, v]) => `${k.replace(/,.*$/, '')} ${pct(v)}`);
  return list.length ? list.join(' · ') : null;
}

/**
 * A verified Instagram account's numbers: followers, the last 28 days'
 * reach and views, engagement on recent posts, and who the audience is.
 * Shown to the creator, to BCN, and to brands on their shortlist.
 */
export default function InstagramStats({ data, compact }: { data: InstagramSummary; compact?: boolean }) {
  const gender = data.demographics.gender;
  const genderLine = gender
    ? Object.entries(gender)
        .map(([k, v]) => `${k === 'F' ? 'Women' : k === 'M' ? 'Men' : 'Other'} ${pct(v)}`)
        .join(' · ')
    : null;

  const numbers: [string, string | null][] = [
    ['Followers', data.followers !== null ? formatFollowers(data.followers) : null],
    ['Reach, 28 days', data.reach28d !== null ? formatFollowers(data.reach28d) : null],
    ['Views, 28 days', data.views28d !== null ? formatFollowers(data.views28d) : null],
    ['Engagement', pct(data.engagementRate)],
  ];
  const audience: [string, string | null][] = [
    ['Ages', top(data.demographics.age, 3)],
    ['Gender', genderLine],
    ['Top cities', top(data.demographics.city, 3)],
    ['Top countries', top(data.demographics.country, 2)],
  ];

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <span className={styles.verified}>
          <BadgeCheck size={16} aria-hidden="true" /> Verified with Instagram
        </span>
        <a href={`https://instagram.com/${data.username}`} target="_blank" rel="noopener noreferrer" className={styles.handle}>
          @{data.username}
        </a>
      </div>
      <dl className={styles.numbers}>
        {numbers
          .filter(([, v]) => v !== null)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {!compact && audience.some(([, v]) => v) && (
        <dl className={styles.audience}>
          {audience
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      )}
      <p className={styles.updated}>Updated {formatDate(data.refreshedAt)}. Refreshed every week.</p>
    </div>
  );
}
