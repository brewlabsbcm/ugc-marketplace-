import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** The home page is the brand landing page now, contact form included.
 *  This keeps old /for-brands links working by landing them on the form. */
export default function ForBrandsPage() {
  redirect(`${ROUTES.home}#contact`);
}
