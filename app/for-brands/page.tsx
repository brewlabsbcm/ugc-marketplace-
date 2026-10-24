import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** Brands have the home page's Brand tab now, contact form included.
 *  This keeps old /for-brands links working by landing them on the form. */
export default function ForBrandsPage() {
  redirect(`${ROUTES.home}?view=brand#contact`);
}
