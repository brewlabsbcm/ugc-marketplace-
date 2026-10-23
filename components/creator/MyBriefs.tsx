import ScriptView from './ScriptView';
import DeliverableSection from './DeliverableSection';
import AgreementView from './AgreementView';
import ChecklistRow from '@/components/shared/ChecklistRow';
import StatusPill from '@/components/shared/StatusPill';
import { deriveChecklist, deriveJourneyStage, stageTone } from '@/lib/journeyStage';
import { cx } from '@/lib/utils';
import type { MyBriefView } from '@/lib/data/deliverable';
import styles from './creator.module.css';

export default function MyBriefs({ briefs }: { briefs: MyBriefView[] }) {
  if (briefs.length === 0) {
    return <p className={styles.groupHint}>No briefs yet. You&rsquo;ll see one here once a brand accepts you.</p>;
  }

  return (
    <div>
      {briefs.map((b) => {
        const stage = deriveJourneyStage(b, true, true);
        return (
          <div key={b.briefId} className={cx(styles.briefCard, 'glass')} data-tone={stageTone(stage)}>
            <div className={styles.briefHead}>
              <div>
                <p className={styles.briefBrand}>{b.brandName}</p>
                <h3>{b.title}</h3>
              </div>
              <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
            </div>
            {b.message && <p className={styles.groupHint}>{b.message}</p>}

            <ChecklistRow steps={deriveChecklist(b, true)} />

            {b.journey.mouReceivedAt ? (
              <>
                <ScriptView content={b.deliverables.script?.content ?? null} />
                <DeliverableSection
                  briefId={b.briefId}
                  deliverable={b.deliverables.video}
                  locked={!b.deliverables.script}
                  lockedMessage="BCN will share a script here first — the video opens up once they do."
                />
              </>
            ) : (
              <AgreementView briefId={b.briefId} link={b.journey.mouLink} sentAt={b.journey.mouSentAt} />
            )}
          </div>
        );
      })}
    </div>
  );
}
