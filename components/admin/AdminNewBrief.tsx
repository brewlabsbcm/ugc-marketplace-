'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm from '@/components/brand/CreateBriefForm';
import { ROUTES } from '@/lib/routes';

/** Briefs → New brief: the brand's own brief form (CreateBriefForm) with a
 *  brand picked first. Saving opens the new brief; cancelling goes back to
 *  the Briefs list. */
export default function AdminNewBrief({
  brands,
  initialBrandId,
}: {
  brands: { id: string; name: string }[];
  initialBrandId?: string;
}) {
  const router = useRouter();
  return (
    <CreateBriefForm
      admin={{ brands, initialBrandId }}
      onCancel={() => router.push(ROUTES.admin.briefs)}
      onDone={(briefId, brandId) =>
        router.push(briefId && brandId ? `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}` : ROUTES.admin.briefs)
      }
    />
  );
}
