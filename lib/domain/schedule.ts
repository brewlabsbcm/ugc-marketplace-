/**
 * Due dates, from the prompt ("Nothing unlocks early. Each step has its own
 * due date worked back from the final delivery date") and "When things go
 * wrong" (reminder a day before, red on the due date, pause freezes dates).
 * Dates are plain yyyy-mm-dd strings in India time, so no time zone maths
 * leaks in. No imports.
 */

export type StepKey = 'agreement' | 'product' | 'script' | 'video';

/** Days before the final delivery date that each step is due. Video leaves room for two rounds of changes. */
export const STEP_LEAD_DAYS: Record<StepKey, number> = { agreement: 21, product: 16, script: 12, video: 6 };

const DAY = 86_400_000;
const parse = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  return format(parse(date) + days * DAY);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parse(to) - parse(from)) / DAY);
}

/**
 * The due date of one step. `pausedDays` is the total time the campaign has
 * been paused so far: every date moves later by that much (pause freezes the
 * dates). `extraDays` is an extension BCN gave this creator.
 */
export function dueDate(step: StepKey, finalDelivery: string, pausedDays = 0, extraDays = 0): string {
  return addDays(finalDelivery, -STEP_LEAD_DAYS[step] + Math.max(0, pausedDays) + Math.max(0, extraDays));
}

export function allDueDates(finalDelivery: string, pausedDays = 0): Record<StepKey, string> {
  return {
    agreement: dueDate('agreement', finalDelivery, pausedDays),
    product: dueDate('product', finalDelivery, pausedDays),
    script: dueDate('script', finalDelivery, pausedDays),
    video: dueDate('video', finalDelivery, pausedDays),
  };
}

/** Whole days a campaign has been paused, from pause date to resume date (or today if still paused). */
export function pausedDaysBetween(pausedOn: string, resumedOn: string | null, today: string): number {
  return Math.max(0, daysBetween(pausedOn, resumedOn ?? today));
}

export type Lateness = 'done' | 'ok' | 'reminder' | 'late' | 'frozen';

/**
 * Where a step stands today: a reminder the day before it is due, red on the
 * due date and after. While the campaign is paused nothing is late.
 */
export function lateness(args: { due: string; today: string; done: boolean; paused: boolean }): Lateness {
  if (args.done) return 'done';
  if (args.paused) return 'frozen';
  const left = daysBetween(args.today, args.due);
  if (left <= 0) return 'late';
  if (left === 1) return 'reminder';
  return 'ok';
}

/** The steps must be due in order; used to refuse a final delivery date too close to start. */
export function scheduleFits(finalDelivery: string, today: string): { ok: true } | { ok: false; reason: string } {
  const first = dueDate('agreement', finalDelivery);
  if (first < today) {
    return { ok: false, reason: `The final delivery date is too close. The agreement step would already be due on ${first}. Pick a date at least ${STEP_LEAD_DAYS.agreement} days away.` };
  }
  return { ok: true };
}

export const STEP_LABEL: Record<StepKey, string> = { agreement: 'Agreement', product: 'Product', script: 'Script', video: 'Video' };

/** Who has to move on each step. The agreement is the creator's to sign; BCN sends the product and writes the script. */
export const STEP_WAITS_ON: Record<StepKey, 'creator' | 'bcn'> = { agreement: 'creator', product: 'bcn', script: 'bcn', video: 'creator' };

export interface ScheduleRow {
  step: StepKey;
  label: string;
  due: string;
  state: Lateness;
}

/**
 * One creator's steps with their due dates and where each stands today.
 * `videoDue` is the date already set for their video, which wins over the one
 * worked back from the final date. With no final date there is no schedule.
 */
export function creatorSchedule(args: {
  finalDelivery: string | null;
  extraDays?: number;
  videoDue?: string | null;
  today: string;
  paused: boolean;
  needsProduct: boolean;
  done: Record<StepKey, boolean>;
}): ScheduleRow[] {
  const { finalDelivery, today, paused, done } = args;
  const steps: StepKey[] = args.needsProduct ? ['agreement', 'product', 'script', 'video'] : ['agreement', 'script', 'video'];
  const rows: ScheduleRow[] = [];
  for (const step of steps) {
    const due = step === 'video' && args.videoDue ? args.videoDue : finalDelivery ? dueDate(step, finalDelivery, 0, args.extraDays ?? 0) : null;
    if (due) rows.push({ step, label: STEP_LABEL[step], due, state: lateness({ due, today, done: done[step], paused }) });
  }
  return rows;
}

/** The first step not done yet, which is the one that can be late. */
export function currentRow(rows: ScheduleRow[]): ScheduleRow | null {
  return rows.find((r) => r.state !== 'done') ?? null;
}
