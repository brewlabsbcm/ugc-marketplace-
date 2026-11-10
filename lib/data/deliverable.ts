import { linkedCopy } from '@/lib/agreementLinks';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { parseWholeNumber } from '@/lib/schemas/brief';
import type { CreatorDeliverables } from '@/lib/data/brief';
import { groupDeliverables, type CreatorJourney } from '@/lib/journeyStage';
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
  /** Whether the creator gets the brand's product, and about it (migration 0043). */
  product: { needed: boolean; details: string | null; returnAfter: boolean };
  /** Every version of each video they've sent and BCN's answer, oldest
   *  first, by the video's id (one entry per Video 1, Video 2, ...). */
  videoHistory: Record<string, VideoVersion[]>;
  /** What BCN pays them for this campaign, in rupees, when known: the
   *  recorded rate when it's a number, else the brief's creator pay. */
  pay: number | null;
}

export interface VideoVersion {
  revision: number;
  content: string;
  submittedAt: string;
  status: string;
  feedback: string | null;
  decidedAt: string | null;
}

export async function getMyBriefs(): Promise<MyBriefView[]> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // Start from the creator's own accepted brief_creators rows, not from
  // `briefs`: since Find work (migrations 0025/0032) a creator can also
  // read every open brief, and reading `briefs` directly pulled all of
  // those in here as campaigns. RLS ("creator reads own accepted
  // brief_creators", migration 0009) scopes these rows to the caller; the
  // decision filter keeps it to briefs they were actually picked for.
  const { data: links, error: linksError } = await supabase
    .from('brief_creators')
    .select(
      'brief_id, creator_id, decision, commercial_rate, commercial_notes, commercials_agreed_at, mou_link, mou_file_path, mou_sent_at, signed_mou_path, signed_mou_uploaded_at, signed_mou_feedback, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at'
    )
    .eq('decision', 'accepted');
  if (linksError) throw linksError;
  if (links.length === 0) return [];

  // Only the columns a creator may read (migration 0046): no brand price,
  // brand email or BCN owner.
  const { data: briefs, error } = await supabase
    .from('briefs')
    .select('id, brand_id, title, message, created_at, product_needed, product_details, product_return, videos_needed')
    .in(
      'id',
      links.map((l) => l.brief_id)
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (briefs.length === 0) return [];

  const briefIds = briefs.map((b) => b.id);
  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  const admin = createAdminClient();

  const [{ data: brands, error: brandsError }, { data: deliverableRows, error: deliverablesError }, dueDates, payByBrief] =
    await Promise.all([
      admin.from('brands').select('id, name').in('id', brandIds),
      supabase.from('deliverables').select('*').in('brief_id', briefIds),
      getVideoDueDates(supabase, briefIds),
      // Service role: a creator can only read pricing on briefs open in Find
      // work, and these are briefs they're already accepted on (RLS above).
      getCreatorPayByBrief(admin, briefIds),
    ]);
  if (brandsError) throw brandsError;
  if (deliverablesError) throw deliverablesError;

  const brandNameById = new Map((brands as { id: string; name: string }[]).map((b) => [b.id, b.name]));
  const linkByBrief = new Map(links.map((l) => [l.brief_id, l]));

  const rowsByBrief = new Map<string, Deliverable[]>();
  for (const d of deliverableRows as Deliverable[]) rowsByBrief.set(d.brief_id, [...(rowsByBrief.get(d.brief_id) ?? []), d]);

  const videoIds = (deliverableRows as Deliverable[]).filter((d) => d.type === 'video').map((d) => d.id);
  const historyByDeliverable = new Map<string, VideoVersion[]>();
  if (videoIds.length) {
    const { data: revisions, error: revisionsError } = await supabase
      .from('deliverable_revisions')
      .select('deliverable_id, revision, content, submitted_at, status, feedback, decided_at')
      .in('deliverable_id', videoIds)
      .order('revision', { ascending: true });
    if (revisionsError && !isMissingSchema(revisionsError)) throw revisionsError;
    for (const r of revisions ?? []) {
      const list = historyByDeliverable.get(r.deliverable_id) ?? [];
      list.push({
        revision: r.revision,
        content: r.content,
        submittedAt: r.submitted_at,
        status: r.status,
        feedback: r.feedback,
        decidedAt: r.decided_at,
      });
      historyByDeliverable.set(r.deliverable_id, list);
    }
  }

  return briefs.map((b) => {
    const link = linkByBrief.get(b.id);
    const deliverables = groupDeliverables(rowsByBrief.get(b.id) ?? [], b.videos_needed);
    const recordedPay = link?.commercial_rate ? parseWholeNumber(link.commercial_rate) : null;
    return {
      briefId: b.id,
      title: b.title,
      message: b.message,
      brandName: brandNameById.get(b.brand_id) ?? '',
      decision: link?.decision ?? 'pending',
      deliverables,
      product: { needed: b.product_needed ?? false, details: b.product_details ?? null, returnAfter: b.product_return ?? false },
      videoHistory: Object.fromEntries(deliverables.videos.map((v) => [v.id, historyByDeliverable.get(v.id) ?? []])),
      pay: recordedPay ?? payByBrief.get(b.id) ?? null,
      journey: {
        commercialRate: link?.commercial_rate ?? null,
        commercialNotes: link?.commercial_notes ?? null,
        commercialsAgreedAt: link?.commercials_agreed_at ?? null,
        mouLink: link?.mou_link ?? null,
        mouHasFile: Boolean(link?.mou_file_path),
        mouSentAt: link?.mou_sent_at ?? null,
        signedMouUploadedAt: link?.signed_mou_uploaded_at ?? null,
        hasSignedMou: Boolean(link?.signed_mou_path),
        signedMouLink: linkedCopy(link?.signed_mou_path),
        signedMouFeedback: link?.signed_mou_feedback ?? null,
        mouReceivedAt: link?.mou_received_at ?? null,
        finalizedAt: link?.finalized_at ?? null,
        shippingStatus: link?.shipping_status ?? 'not_shipped',
        shippingTracking: link?.shipping_tracking ?? null,
        shippedAt: link?.shipped_at ?? null,
        deliveredAt: link?.delivered_at ?? null,
        completedAt: link?.completed_at ?? null,
        paymentCompletedAt: link?.payment_completed_at ?? null,
        videoDueDate: dueDates.get(`${b.id}:${link?.creator_id}`) ?? null,
      },
    };
  });
}
