import { FileSignature } from 'lucide-react';
import StatusPill from '@/components/shared/StatusPill';
import styles from './creator.module.css';

/** Read-only, same shape as ScriptView — the creator never edits this, only
 *  reads the link BCN shares (brief_creators.mou_link). Sending the signed
 *  copy back and marking it received both happen outside the platform
 *  (email + admin's own "Mark received" action); this just shows where
 *  things stand so the creator knows the script/video screen is waiting on
 *  this, not on them doing anything further here. */
export default function AgreementView({ link, sentAt }: { link: string | null; sentAt: string | null }) {
  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          <FileSignature size={14} aria-hidden="true" />
          Agreement
        </span>
        {sentAt && <StatusPill status="pending" tone="warning" label="Awaiting signed copy" />}
      </div>

      {sentAt ? (
        <>
          {link && (
            <p className={styles.contentBox}>
              <a href={link} target="_blank" rel="noreferrer" className={styles.contentLink}>
                View your agreement
              </a>
            </p>
          )}
          <p className={styles.groupHint}>
            Review and sign it, then send the signed copy back to BCN by email. Your script and video steps open up
            here once we&rsquo;ve confirmed we have it.
          </p>
        </>
      ) : (
        <p className={styles.groupHint}>
          BCN will share your agreement here once your commercials are finalized — your script and video steps open
          up right after.
        </p>
      )}
    </div>
  );
}
