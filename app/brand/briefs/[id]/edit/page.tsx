import { notFound, redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import CreateBriefPanel from '@/components/brand/CreateBriefPanel';
import { getBrandDashboard } from '@/lib/data/brief';
import { getReferenceFiles } from '@/lib/data/operations';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brief · blackcoffee network' };

/** A brand editing its own brief while it's a draft or waiting for BCN.
 *  Once BCN accepts it, what it asks for is fixed (migration 0043), so the
 *  page sends them back to Briefs. */
export default async function BrandEditBriefPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const entry = found.briefs.find((b) => b.brief.id === params.id);
  if (!entry) notFound();
  const b = entry.brief;
  if (b.review_status !== 'draft' && b.review_status !== 'pending') redirect(ROUTES.brand.dashboard);

  const files = (await getReferenceFiles([b.id]))[b.id] ?? [];

  return (
    <BrandShell
      pageTitle={b.review_status === 'draft' ? 'Edit draft' : 'Edit brief'}
      pageSub={
        b.review_status === 'draft'
          ? b.returned_at
            ? 'BCN sent this back with questions. Update it, then send it again.'
            : 'Not sent yet. Save as often as you like, then send it to BCN.'
          : 'BCN is reviewing this brief. You can change it until they accept it.'
      }
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <CreateBriefPanel
        existing={{
          id: b.id,
          reviewStatus: b.review_status,
          returnNote: b.return_note ?? null,
          returnedAt: b.returned_at ?? null,
          title: b.title,
          message: b.message,
          deliverables: b.deliverables,
          creatorsNeeded: b.creators_needed,
          videosNeeded: b.videos_needed,
          maxBudget: b.max_budget,
          estimatedPay: b.estimated_pay,
          contentFormat: b.content_format,
          deadline: b.deadline,
          requiredPlatform: b.required_platform,
          productNeeded: b.product_needed,
          productDetails: b.product_details,
          productUnits: b.product_units,
          productReturn: b.product_return,
          referenceLinks: b.reference_links ?? [],
          files: files.map((f) => ({ id: f.id, name: f.name })),
        }}
      />
    </BrandShell>
  );
}
