import { FileText } from 'lucide-react';
import StatusPill from '@/components/shared/StatusPill';
import styles from './creator.module.css';

/** Read-only — the creator never writes a script, only reads the one BCN
 *  shares (see migration 0016). */
export default function ScriptView({ content }: { content: string | null }) {
  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          <FileText size={14} aria-hidden="true" />
          Script
        </span>
        {content && <StatusPill status="approved" label="Ready" />}
      </div>
      {content ? (
        <p className={styles.contentBox}>{content}</p>
      ) : (
        <p className={styles.groupHint}>BCN hasn&rsquo;t shared a script for this brief yet.</p>
      )}
    </div>
  );
}
