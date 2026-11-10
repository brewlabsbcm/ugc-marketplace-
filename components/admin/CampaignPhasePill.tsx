import StatusPill, { type Tone } from '@/components/shared/StatusPill';
import { PHASE_LABEL, type CampaignPhase } from '@/lib/tracker';
import styles from './admin.module.css';

const TONE: Record<CampaignPhase, Tone> = {
  request: 'warning',
  declined: 'danger',
  setup: 'neutral',
  running: 'info',
  finished: 'success',
};

/** A campaign's phase (lib/tracker.ts campaignPhase), with a small tag when
 *  it's also open for creators to apply in Find work. */
export default function CampaignPhasePill({ phase, inFindWork }: { phase: CampaignPhase; inFindWork: boolean }) {
  return (
    <span className={styles.phasePill}>
      <StatusPill status={phase} tone={TONE[phase]} label={PHASE_LABEL[phase]} />
      {inFindWork && <span className={styles.findWorkTag}>Open in Find work</span>}
    </span>
  );
}
