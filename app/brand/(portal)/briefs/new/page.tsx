import { redirect } from 'next/navigation';
import { requireBrand } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

/** Brands do not write briefs any more: BCN does. Old links land on the request box. */
export default async function BrandCreateBriefPage() {
  await requireBrand();
  redirect(ROUTES.brand.request);
}
