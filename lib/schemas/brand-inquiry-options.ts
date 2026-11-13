/** The contact form's fixed option lists, kept apart from the Zod schema
 *  (brand-inquiry.ts) so the landing page's services section can name
 *  them without pulling Zod into the page's first load. SERVICES also
 *  names the rows of that section, in the same order. */

export const SERVICES = [
  'UGC videos',
  'Creator partnerships',
  'Product seeding',
  'UGC for paid ads',
  'Something else',
] as const;

export const BUDGETS = ['₹25k to ₹50k', '₹50k to ₹2L', '₹2L to ₹5L', 'Above ₹5L', 'Not sure yet'] as const;
