import ScriptView from './ScriptView';
import DeliverableSection from './DeliverableSection';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';

export default function MyBriefs({ briefs }: { briefs: MyBriefView[] }) {
  if (briefs.length === 0) {
    return <p className={styles.groupHint}>No briefs yet. You&rsquo;ll see one here once a brand accepts you.</p>;
  }

  return (
    <div>
      {briefs.map((b) => (
        <div key={b.briefId} className={styles.briefCard}>
          <p className={styles.briefBrand}>{b.brandName}</p>
          <h3>{b.title}</h3>
          {b.message && <p className={styles.groupHint}>{b.message}</p>}

          <ScriptView content={b.deliverables.script?.content ?? null} />
          <DeliverableSection
            briefId={b.briefId}
            deliverable={b.deliverables.video}
            locked={!b.deliverables.script}
            lockedMessage="BCM will share a script here first — the video opens up once they do."
          />
        </div>
      ))}
    </div>
  );
}
