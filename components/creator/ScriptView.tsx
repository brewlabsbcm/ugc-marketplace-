import { FileText } from '@/components/ui/icons';
import StatusPill from '@/components/shared/StatusPill';
import DocPreview from '@/components/shared/DocPreview';
import styles from './creator.module.css';

/** Read-only, the creator never writes a script, only reads the one BCN
 *  shares (see migration 0016). A Google Doc, Drive file or PDF shows right
 *  here (DocPreview), so they don't have to leave their campaign to read it. */
export default function ScriptView({ content, label = 'Script' }: { content: string | null; label?: string }) {
  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>
          <FileText size={14} aria-hidden="true" />
          {label}
        </span>
        {content && <StatusPill status="approved" label="Ready" />}
      </div>
      {content ? (
        <DocPreview
          content={content}
          defaultOpen
          hint="Not showing? Use Open to read it in Google Docs, or ask BCN to share it as “anyone with the link can view”."
        />
      ) : (
        <p className={styles.groupHint}>BCN hasn&rsquo;t shared a script for this brief yet.</p>
      )}
    </div>
  );
}
