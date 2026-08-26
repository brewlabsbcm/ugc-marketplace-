import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import CreatorEditForm from '@/components/admin/CreatorEditForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorForEdit } from '@/lib/data/admin';
import { getCategories, getContentStyles } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';
import type { AdminCreatorEditInput } from '@/lib/schemas/creator';

export const metadata = { title: 'Edit creator · blackcoffee. UGC' };

export default async function EditCreatorPage({ params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [creator, categories, contentStyles] = await Promise.all([
    getCreatorForEdit(params.id),
    getCategories(),
    getContentStyles(),
  ]);

  if (!creator) notFound();

  const defaultValues: AdminCreatorEditInput = {
    fullName: creator.full_name,
    city: creator.city,
    phone: creator.phone,
    email: creator.email,
    categoryIds: creator.categories.map((c) => c.id),
    contentStyles: creator.content_styles,
    languages: creator.languages,
    shootSetup: creator.shoot_setup as AdminCreatorEditInput['shootSetup'],
    turnaround: creator.turnaround as AdminCreatorEditInput['turnaround'],
    rateBand: creator.rate_band as AdminCreatorEditInput['rateBand'],
    bio: creator.bio,
    availability: creator.availability,
  };

  return (
    <AdminShell
      pageTitle={`Edit ${creator.full_name}`}
      pageSub="Everything except payout details. Categories are admin-managed and separate from what the creator originally applied under."
      sessionEmail={session.email}
    >
      <CreatorEditForm
        creatorId={creator.id}
        defaultValues={defaultValues}
        categories={categories}
        contentStyles={contentStyles}
      />
    </AdminShell>
  );
}
