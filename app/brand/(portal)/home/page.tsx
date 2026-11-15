import { redirect } from 'next/navigation';
import { requireBrand } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

/** Campaigns is a brand's home now; this address is kept for old links and bookmarks. */
export default async function BrandHomePage() {
  await requireBrand();
  redirect(ROUTES.brand.campaigns);
}
