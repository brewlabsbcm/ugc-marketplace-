import { safeHref } from '@/lib/safeUrl';
import { formatDate } from '@/lib/utils';
import { pieceNumbered } from '@/lib/pieces';
import type { BrandVideos } from '@/lib/videoGroups';
import styles from './FinalVideos.module.css';

/**
 * Every final (approved) video in one simple list: campaign, then each
 * brief with its video link. BCN and creators also see the brand above the
 * campaign. A creator sees only their own, so their name is left out.
 */
export default function FinalVideos({
  groups,
  showBrand,
  showCreator,
  empty,
}: {
  groups: BrandVideos[];
  showBrand: boolean;
  showCreator: boolean;
  empty: string;
}) {
  if (groups.length === 0) return <p className={styles.empty}>{empty}</p>;

  return (
    <div className={styles.wrap}>
      {groups.map((brand) => (
        <section key={brand.brandId} className={styles.brand}>
          {showBrand && <h2 className={styles.brandName}>{brand.brandName}</h2>}
          {brand.campaigns.map((campaign) => (
            <div key={campaign.campaignId} className={styles.campaign}>
              <div className={styles.campaignHead}>
                <h3 className={styles.campaignName}>{campaign.campaignName}</h3>
                <span className={styles.count}>
                  {campaign.count} approved
                </span>
              </div>
              <ul className={styles.list}>
                {campaign.briefs.flatMap((brief) =>
                  brief.videos.map((video) => (
                    <li key={video.id} className={styles.row}>
                      <span className={styles.main}>
                        <span className={styles.briefName}>
                          {brief.briefTitle}
                          {video.slot > 1 ? ` · ${pieceNumbered(video.slot)}` : ''}
                        </span>
                        <span className={styles.meta}>
                          {[showCreator ? video.creatorName : null, video.approvedAt ? `approved ${formatDate(video.approvedAt)}` : null].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {safeHref(video.link) ? (
                        <a href={safeHref(video.link)} target="_blank" rel="noopener noreferrer" className={styles.open}>
                          Open
                        </a>
                      ) : (
                        <span className={styles.meta}>{video.link}</span>
                      )}
                    </li>
                  ))
                )}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
