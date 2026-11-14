import AdminShell from '@/components/admin/AdminShell';
import SettingsTabs from '@/components/admin/SettingsTabs';
import ListsEditor, { type ListItemRow } from '@/components/admin/ListsEditor';
import { requireAdmin } from '@/lib/admin/guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import adminStyles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Lists · blackcoffee network' };

/**
 * The choices on the creator application, the creator profile and admin's
 * creator form. Changes show on those forms straight away. Hidden items
 * stay on the creators who chose them.
 */
export default async function AdminListsPage() {
  const session = await requireAdmin();
  const admin = createAdminClient();

  const [categories, styles, options, creatorCategories, creators] = await Promise.all([
    admin.from('categories').select('id, slug, label, is_active, sort_order').order('sort_order'),
    admin.from('content_styles').select('id, slug, label, is_active, sort_order').order('sort_order'),
    admin.from('option_items').select('id, list, value, label, rtl, is_active, sort_order').order('sort_order'),
    admin.from('creator_categories').select('category_id'),
    admin.from('creators').select('content_styles, languages, equipment'),
  ]);
  if (categories.error) throw categories.error;
  if (styles.error) throw styles.error;

  const count = (values: string[]) => values.reduce<Record<string, number>>((acc, v) => ((acc[v] = (acc[v] ?? 0) + 1), acc), {});
  const usage = {
    category: count((creatorCategories.data ?? []).map((c) => c.category_id)),
    style: count((creators.data ?? []).flatMap((c) => c.content_styles ?? [])),
    language: count((creators.data ?? []).flatMap((c) => c.languages ?? [])),
    equipment: count((creators.data ?? []).flatMap((c) => c.equipment ?? [])),
  };

  const optionsMissing = isMissingSchema(options.error);
  const optionRows = (list: 'language' | 'equipment'): ListItemRow[] =>
    (options.data ?? [])
      .filter((o) => o.list === list)
      .map((o) => ({ id: o.id, label: o.label, value: o.value, active: o.is_active, rtl: o.rtl }));
  const needs0053 = optionsMissing
    ? 'This list moves into the database with migration 0053. Until it’s applied, forms use the built-in list and it can’t be edited here.'
    : undefined;

  return (
    <AdminShell pageTitle="Settings" pageSub="Your account, the admin team, and the lists forms choose from.">
      <SettingsTabs active="lists" owner={session.role === 'owner'} />
      <div className={adminStyles.stack}>
        <ListsEditor
          list="category"
          title="Categories"
          description="What a creator makes content about. Used to filter creators and to match them to briefs."
          items={categories.data.map((c) => ({ id: c.id, label: c.label, value: c.id, active: c.is_active }))}
          usage={usage.category}
        />
        <ListsEditor
          list="style"
          title="Content styles"
          description="The kinds of video a creator shoots."
          items={styles.data.map((s) => ({ id: s.id, label: s.label, value: s.slug, active: s.is_active }))}
          usage={usage.style}
        />
        <ListsEditor
          list="language"
          title="Languages"
          description="Write each name in its own script, as creators read it."
          items={optionRows('language')}
          usage={usage.language}
          unavailable={needs0053}
        />
        <ListsEditor
          list="equipment"
          title="Equipment"
          description="What creators can shoot with."
          items={optionRows('equipment')}
          usage={usage.equipment}
          unavailable={needs0053}
        />
      </div>
    </AdminShell>
  );
}
