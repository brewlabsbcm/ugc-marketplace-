/**
 * Rupees typed into a form: "50000", "50,000", "1,50,000", "₹ 50,000" or
 * "50,000.00". Anything else (letters, a minus sign, two decimal points) is
 * NaN, so it is refused instead of being quietly turned into some other
 * number or dropped.
 */
export function toRupees(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return Number.NaN;
  const s = value.trim();
  if (!/^₹?\s*\d+(,\d+)*(\.0{1,2})?$/.test(s)) return Number.NaN;
  return Number(s.replace(/[₹,\s]/g, ''));
}
