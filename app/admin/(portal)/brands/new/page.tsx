import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BrandForm from '@/components/admin/BrandForm';
import { requireCapability } from '@/lib/admin/guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { can } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brand · blackcoffee network' };

/**
 * Add a brand. Opened from an enquiry ("Create brand"), the form arrives
 * filled in from it: company name, contact email and phone. Brands cannot
 * register themselves, so this is the only way an account is made.
 */
export default async function NewBrandPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const session = await requireCapability('brands.create');
  if (!can(session.role, 'brands.create')) redirect(ROUTES.admin.brands);

  const { lead: leadId } = await searchParams;
  let initial: { name: string; contactEmail: string; contactPhone: string; status: 'active' } | undefined;
  let validLeadId: string | undefined;
  if (leadId && /^[0-9a-f-]{36}$/i.test(leadId)) {
    const { data: lead } = await createAdminClient()
      .from('leads')
      .select('id, brand_name, email, phone, converted_brand_id')
      .eq('id', leadId)
      .maybeSingle();
    if (lead?.converted_brand_id) redirect(`${ROUTES.admin.brands}/${lead.converted_brand_id}`);
    if (lead) {
      validLeadId = lead.id;
      initial = { name: lead.brand_name, contactEmail: lead.email, contactPhone: lead.phone ?? '', status: 'active' };
    }
  }

  return (
    <AdminShell pageTitle="Add a brand" back={{ href: validLeadId ? ROUTES.admin.leads : ROUTES.admin.brands, label: validLeadId ? 'Enquiries' : 'All brands' }}>
      <BrandForm mode="create" initialValues={initial} leadId={validLeadId} />
    </AdminShell>
  );
}
