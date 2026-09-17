import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { CreatorDeliverables } from '@/lib/data/brief';
import type { CreatorJourney } from '@/lib/journeyStage';
import type { Deliverable, BriefDecision } from '@/lib/types';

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
  decision: BriefDecision;
  deliverables: CreatorDeliverables;
  journey: CreatorJourney;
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

  const [
    { data: brands, error: brandsError },
    { data: deliverableRows, error: deliverablesError },
    { data: links, error: linksError },
  ] = await Promise.all([
    admin.from('brands').select('id, name').in('id', brandIds),
    supabase.from('deliverables').select('*').in('brief_id', briefIds),
    // RLS ("creator reads own accepted brief_creators", migration 0009)
    // already scopes this to the caller's own rows — no explicit creator-id
    // filter needed, same reasoning the `briefs` query above already relies
    // on.
    supabase
      .from('brief_creators')
      .select(
        'brief_id, decision, commercial_rate, commercial_notes, commercials_agreed_at, mou_link, mou_sent_at, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at'
      )
      .in('brief_id', briefIds),
  ]);
  if (brandsError) throw brandsError;
  if (deliverablesError) throw deliverablesError;
  if (linksError) throw linksError;

  const brandNameById = new Map((brands as { id: string; name: string }[]).map((b) => [b.id, b.name]));
  const linkByBrief = new Map(links.map((l) => [l.brief_id, l]));

  const deliverablesByBrief = new Map<string, CreatorDeliverables>();
  for (const d of deliverableRows as Deliverable[]) {
    const entry = deliverablesByBrief.get(d.brief_id) ?? { script: null, video: null };
    if (d.type === 'script') entry.script = d;
    else entry.video = d;
    deliverablesByBrief.set(d.brief_id, entry);
  }

  return briefs.map((b) => {
    const link = linkByBrief.get(b.id);
    return {
      briefId: b.id,
      title: b.title,
      message: b.message,
      brandName: brandNameById.get(b.brand_id) ?? '',
      decision: link?.decision ?? 'pending',
      deliverables: deliverablesByBrief.get(b.id) ?? { script: null, video: null },
      journey: {
        commercialRate: link?.commercial_rate ?? null,
        commercialNotes: link?.commercial_notes ?? null,
        commercialsAgreedAt: link?.commercials_agreed_at ?? null,
        mouLink: link?.mou_link ?? null,
        mouSentAt: link?.mou_sent_at ?? null,
        mouReceivedAt: link?.mou_received_at ?? null,
        finalizedAt: link?.finalized_at ?? null,
        shippingStatus: link?.shipping_status ?? 'not_shipped',
        shippingTracking: link?.shipping_tracking ?? null,
        shippedAt: link?.shipped_at ?? null,
        deliveredAt: link?.delivered_at ?? null,
        completedAt: link?.completed_at ?? null,
        paymentCompletedAt: link?.payment_completed_at ?? null,
      },
    };
  });
}
