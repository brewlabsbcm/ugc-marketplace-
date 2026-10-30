/**
 * A creator's track record across briefs, for their admin history page.
 * Pure, so it's unit tested (creatorStats.test.ts).
 */
export interface CampaignRecord {
  completedAt: string | null;
  paymentCompletedAt: string | null;
  /** YYYY-MM-DD. */
  videoDueDate: string | null;
  /** When their (latest) video link went in. */
  videoSubmittedAt: string | null;
  /** What BCN pays them for this campaign, in rupees, when known. */
  pay: number | null;
}

export interface CreatorStats {
  campaigns: number;
  completed: number;
  /** Share of videos with a due date that came in on or before it; null
   *  when none has both yet. */
  onTimeRate: number | null;
  paid: number;
  owed: number;
}

export function creatorStats(records: CampaignRecord[]): CreatorStats {
  const timed = records.filter((r) => r.videoDueDate && r.videoSubmittedAt);
  const onTime = timed.filter((r) => r.videoSubmittedAt!.slice(0, 10) <= r.videoDueDate!).length;
  return {
    campaigns: records.length,
    completed: records.filter((r) => r.completedAt).length,
    onTimeRate: timed.length ? onTime / timed.length : null,
    paid: records.reduce((sum, r) => sum + (r.paymentCompletedAt && r.pay ? r.pay : 0), 0),
    owed: records.reduce((sum, r) => sum + (r.completedAt && !r.paymentCompletedAt && r.pay ? r.pay : 0), 0),
  };
}

