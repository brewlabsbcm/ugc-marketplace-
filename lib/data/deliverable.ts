import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { CreatorDeliverables } from '@/lib/data/brief';
import type { Deliverable } from '@/lib/types';

/**
 * The creator's own view of the briefs they're accepted on. Runs under
 * their real Supabase session — RLS on briefs/brief_creators/deliverables
 * (migration 0009) is what actually scopes this to their own rows.
 *
 * `brands.name` is the one field with no creator-facing RLS policy at all
 * (only a brand can read its own row), so — same reasoning as
 * getBrandDashboard() escalating to read a creator's name — that one lookup
 * goes through the service-role client once the RLS-scoped query above has
 * already proven which briefs this creator is actually accepted on.
 */
export interface MyBriefView {
  briefId: string;
  title: string;
  message: string;
  brandName: string;
  deliverables: CreatorDeliverables;
}

export async function getMyBriefs(): Promise<MyBriefView[]> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: briefs, error } = await supabase
    .from('briefs')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (briefs.length === 0) return [];

  const briefIds = briefs.map((b) => b.id);
  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  const admin = createAdminClient();

  const [{ data: brands, error: brandsError }, { data: deliverableRows, error: deliverablesError }] =
    await Promise.all([
      admin.from('brands').select('id, name').in('id', brandIds),
      supabase.from('deliverables').select('*').in('brief_id', briefIds),
    ]);
  if (brandsError) throw brandsError;
  if (deliverablesError) throw deliverablesError;

  const brandNameById = new Map((brands as { id: string; name: string }[]).map((b) => [b.id, b.name]));

  const deliverablesByBrief = new Map<string, CreatorDeliverables>();
  for (const d of deliverableRows as Deliverable[]) {
    const entry = deliverablesByBrief.get(d.brief_id) ?? { script: null, video: null };
    if (d.type === 'script') entry.script = d;
    else entry.video = d;
    deliverablesByBrief.set(d.brief_id, entry);
  }

  return briefs.map((b) => ({
    briefId: b.id,
    title: b.title,
    message: b.message,
    brandName: brandNameById.get(b.brand_id) ?? '',
    deliverables: deliverablesByBrief.get(b.id) ?? { script: null, video: null },
  }));
}
