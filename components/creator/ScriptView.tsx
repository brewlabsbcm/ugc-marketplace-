import styles from './creator.module.css';

/** Read-only — the creator never writes a script, only reads the one BCM
 *  shares (see migration 0016). */
export default function ScriptView({ content }: { content: string | null }) {
  return (
    <div className={styles.deliverableBlock}>
      <div className={styles.deliverableHead}>
        <span className={styles.groupLabel}>Script</span>
      </div>
      {content ? (
        <p className={styles.contentBox}>{content}</p>
      ) : (
        <p className={styles.groupHint}>BCM hasn&rsquo;t shared a script for this brief yet.</p>
      )}
    </div>
  );
}
