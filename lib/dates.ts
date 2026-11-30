/**
 * Dates typed into forms (YYYY-MM-DD), checked the same way everywhere.
 * "Today" is India's today, because that is where BCN and its creators are.
 */

/** Today in India, as YYYY-MM-DD. */
export const todayIST = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** A real calendar date: not "2026-02-31", not "tomorrow", not "dscsc". */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Why a "needed by" date can't be used, or null when it's fine. A date in the
 * past is refused, unless it's the date the record already had (so saving
 * an old campaign for another reason still works).
 */
export function deadlineProblem(value: string | null | undefined, label: string, previous?: string | null): string | null {
  if (!value) return null;
  if (!isRealDate(value)) return `${label}: pick a real date.`;
  if (value === previous) return null;
  if (value < todayIST()) return `${label} can’t be in the past. Pick today or later.`;
  return null;
}

const readable = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Why a brief can't be due on this date, given its campaign: not after the
 * campaign's own date, not before it starts. The database holds the same
 * rule (migration 0062).
 */
export function briefDateProblem(deadline: string | null | undefined, campaign: { due_on: string | null; starts_on?: string | null } | null): string | null {
  if (!deadline || !campaign) return null;
  if (campaign.due_on && deadline > campaign.due_on) return `The campaign is due on ${readable(campaign.due_on)}, so this brief can’t be due later.`;
  if (campaign.starts_on && deadline < campaign.starts_on) return `The campaign starts on ${readable(campaign.starts_on)}, so this brief can’t be due earlier.`;
  return null;
}
