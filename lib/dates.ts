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
