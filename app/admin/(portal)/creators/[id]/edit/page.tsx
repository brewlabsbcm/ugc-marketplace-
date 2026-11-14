import { notFound } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import CreatorEditForm from '@/components/admin/CreatorEditForm';
import { requireAdmin } from '@/lib/admin/guard';
import { getCreatorForEdit } from '@/lib/data/admin';
import { getCategories, getContentStyles, getOptionList } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';
import type { AdminCreatorEditInput } from '@/lib/schemas/creator';

export const metadata = { title: 'Edit creator · blackcoffee network' };

export default async function EditCreatorPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  await requireAdmin();

  const [creator, categories, contentStyles, languageOptions, equipmentOptions] = await Promise.all([
    getCreatorForEdit(params.id),
    getCategories(),
    getContentStyles(),
    getOptionList('language'),
    getOptionList('equipment'),
  ]);

  if (!creator) notFound();

  const defaultValues: AdminCreatorEditInput = {
    fullName: creator.full_name,
    city: creator.city ?? '',
    phone: creator.phone ?? '',
    email: creator.email ?? '',
    gender: creator.gender as AdminCreatorEditInput['gender'],
    ageGroup: creator.age_group as AdminCreatorEditInput['ageGroup'],
    referredBy: creator.referred_by ?? '',
    categoryIds: creator.categories.map((c) => c.id),
    contentStyles: creator.content_styles,
    languages: creator.languages,
    equipment: creator.equipment,
    turnaround: creator.turnaround as AdminCreatorEditInput['turnaround'],
    rateBand: creator.rate_band as AdminCreatorEditInput['rateBand'],
    bio: creator.bio,
  };

  return (
    <AdminShell
      pageTitle={`Edit ${creator.full_name}`}
      pageSub="What BCN and brands see about this creator. The creator can also edit their own profile."
      back={{ href: `${ROUTES.admin.creators}/${creator.id}`, label: creator.full_name }}
    >
      <CreatorEditForm
        creatorId={creator.id}
        status={creator.status}
        defaultValues={defaultValues}
        categories={categories}
        contentStyles={contentStyles}
        languageOptions={languageOptions}
        equipmentOptions={equipmentOptions}
      />
    </AdminShell>
  );
}
