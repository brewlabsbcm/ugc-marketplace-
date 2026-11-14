/**
 * Phone numbers with their country code, stored as "+91 9876543210": the
 * code, one space, then the digits. Shared by the form field and the Zod
 * schemas so both agree on what's valid.
 */

export interface DialCode {
  code: string;
  country: string;
  /** Digits expected after the code, when the country has one fixed length. */
  digits?: number;
}

/** India first; then where BCN's creators and brands most often are. */
export const DIAL_CODES: DialCode[] = [
  { code: '+91', country: 'India', digits: 10 },
  { code: '+971', country: 'United Arab Emirates', digits: 9 },
  { code: '+1', country: 'United States or Canada', digits: 10 },
  { code: '+44', country: 'United Kingdom', digits: 10 },
  { code: '+65', country: 'Singapore', digits: 8 },
  { code: '+61', country: 'Australia', digits: 9 },
  { code: '+966', country: 'Saudi Arabia', digits: 9 },
  { code: '+974', country: 'Qatar', digits: 8 },
  { code: '+965', country: 'Kuwait', digits: 8 },
  { code: '+968', country: 'Oman', digits: 8 },
  { code: '+973', country: 'Bahrain', digits: 8 },
  { code: '+977', country: 'Nepal', digits: 10 },
  { code: '+880', country: 'Bangladesh', digits: 10 },
  { code: '+94', country: 'Sri Lanka', digits: 9 },
  { code: '+60', country: 'Malaysia' },
  { code: '+49', country: 'Germany' },
  { code: '+33', country: 'France' },
];

export const DEFAULT_DIAL_CODE = '+91';

const BY_LENGTH = [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length);

/** Splits a stored number into its code and digits. Older numbers saved
 *  without a code are treated as Indian. */
export function splitPhone(value: string | null | undefined): { code: string; number: string } {
  const v = (value ?? '').trim();
  if (!v) return { code: DEFAULT_DIAL_CODE, number: '' };
  if (v.startsWith('+')) {
    // "+91 98..." (with the space) is unambiguous; without one, the
    // longest known code wins.
    const spaced = v.match(/^(\+\d{1,4})\s+(.*)$/);
    if (spaced) return { code: spaced[1], number: spaced[2].replace(/\D/g, '') };
    const known = BY_LENGTH.find((d) => v.startsWith(d.code));
    if (known) return { code: known.code, number: v.slice(known.code.length).replace(/\D/g, '') };
  }
  const digits = v.replace(/\D/g, '');
  return { code: DEFAULT_DIAL_CODE, number: digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.replace(/^0(?=\d{10}$)/, '') };
}

export function joinPhone(code: string, number: string): string {
  const digits = number.replace(/\D/g, '').slice(0, 15);
  return digits ? `${code} ${digits}` : '';
}

/** A problem with the number, in words, or null when it's fine. */
export function phoneProblem(value: string): string | null {
  const { code, number } = splitPhone(value);
  if (!number) return 'Enter your phone number.';
  const known = DIAL_CODES.find((d) => d.code === code);
  if (known?.digits && number.length !== known.digits) {
    return `${known.country} numbers have ${known.digits} digits after ${code}. This one has ${number.length}.`;
  }
  if (number.length < 6 || number.length > 14) return 'That number looks too short or too long.';
  return null;
}
