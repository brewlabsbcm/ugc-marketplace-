import { redirect } from 'next/navigation';
import { requireBrand } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

/** The separate Briefs list is gone: a brand opens a campaign to see its briefs. Kept for old links. */
export default async function BrandBriefsPage() {
  await requireBrand();
  redirect(ROUTES.brand.campaigns);
}
