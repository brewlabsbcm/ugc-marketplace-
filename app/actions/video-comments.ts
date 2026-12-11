'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { videoStillCounts } from '@/lib/domain/journey';
import { getAdminSession } from '@/lib/admin/guard';
import { runnerDeniedForBrief } from '@/lib/admin/runner';
import { maySeeCampaign } from '@/lib/admin/scope';
import { getActiveBrand } from '@/lib/auth/current';
import { ADMIN_SESSION_ENDED, SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { logBriefEvent } from '@/lib/activity';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { brandVideoCommentUpdate } from '@/lib/teamUpdates';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES, brandBriefPath } from '@/lib/routes';
import type { VideoComment } from '@/lib/types';

export interface CommentResult {
  ok: boolean;
  message: string;
}

const bodySchema = z.string().trim().min(1, 'Write a comment first.').max(1000, 'Keep it under 1,000 characters.');
const MAX_COMMENTS_PER_VIDEO = 60;
const NEEDS_0059 = 'Comments need migration 0059. Ask BCN to apply it.';

/**
 * A brand's comment on a video. Runs on the service role after checking that
 * the video is on one of the brand's own briefs (the brand id comes from its
 * session, never from the browser). BCN is told, and passes it to the creator:
 * a brand never writes to a creator directly.
 */
export async function addBrandVideoComment(deliverableId: string, body: string): Promise<CommentResult> {
  const brand = await getActiveBrand();
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!z.string().uuid().safeParse(deliverableId).success) return { ok: false, message: 'That video is no longer there. Refresh the page.' };

  const admin = createAdminClient();
  const { data: video } = await admin.from('deliverables').select('id, brief_id, creator_id, type, slot, status').eq('id', deliverableId).eq('type', 'video').maybeSingle();
  if (!video) return { ok: false, message: 'That video is no longer there. Refresh the page.' };
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id').eq('id', video.brief_id).eq('brand_id', brand.id).maybeSingle();
  if (!brief) return { ok: false, message: 'That video is no longer there. Refresh the page.' };
  // The page no longer shows a dropped creator's unfinished video, so it takes no comment either.
  const { data: part } = brief.campaign_id
    ? await admin.from('campaign_creators').select('dropped_at').eq('campaign_id', brief.campaign_id).eq('creator_id', video.creator_id).maybeSingle()
    : { data: null };
  if (!videoStillCounts(video.status, Boolean(part?.dropped_at))) return { ok: false, message: 'That video is no longer there. Refresh the page.' };

  const { count } = await admin.from('video_comments').select('id', { count: 'exact', head: true }).eq('deliverable_id', deliverableId);
  if ((count ?? 0) >= MAX_COMMENTS_PER_VIDEO) return { ok: false, message: 'This video has a lot of comments already. Message BCN instead.' };

  const { error } = await admin.from('video_comments').insert({ deliverable_id: video.id, brief_id: brief.id, author: 'brand', author_name: brand.name, body: parsed.data });
  if (error) return { ok: false, message: isMissingSchema(error) ? NEEDS_0059 : 'We couldn’t save your comment. Try again.' };

  const { data: creator } = await admin.from('creators').select('full_name').eq('id', video.creator_id).maybeSingle();
  const what = `${creator?.full_name ?? 'a creator'}'s video for ${brief.title}`;
  await logBriefEvent({ briefId: brief.id, creatorId: video.creator_id, actor: brand.name, summary: `${brand.name} commented on ${creator?.full_name ?? 'the creator'}'s video: "${parsed.data}"` });
  await notifyTeam(brandVideoCommentUpdate(brand.name, what, parsed.data, await adminBriefLink(brand.id, brief.id)));

  revalidatePath(brandBriefPath(brief.id));
  revalidatePath(`${ROUTES.admin.brands}/${brand.id}/briefs/${brief.id}`);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: 'Comment added. BCN has been told.' };
}

/** BCN's reply in the same thread, so the brand knows what happened to its comment. */
export async function addBcnVideoComment(deliverableId: string, body: string): Promise<CommentResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data: video } = await admin.from('deliverables').select('id, brief_id').eq('id', deliverableId).eq('type', 'video').maybeSingle();
  if (!video) return { ok: false, message: 'That video is no longer there.' };
  { const denied = await runnerDeniedForBrief(admin, session, video.brief_id); if (denied) return denied; }
  const { data: brief } = await admin.from('briefs').select('brand_id').eq('id', video.brief_id).maybeSingle();

  const { error } = await admin.from('video_comments').insert({ deliverable_id: video.id, brief_id: video.brief_id, author: 'bcn', author_name: 'BCN', body: parsed.data });
  if (error) return { ok: false, message: isMissingSchema(error) ? NEEDS_0059 : 'Could not save the reply.' };

  revalidatePath(brandBriefPath(video.brief_id));
  if (brief) revalidatePath(`${ROUTES.admin.brands}/${brief.brand_id}/briefs/${video.brief_id}`);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: 'Reply added. The brand sees it.' };
}

/** The thread on one video, for BCN's review panel. */
export async function listVideoComments(deliverableId: string): Promise<VideoComment[]> {
  const session = await getAdminSession();
  if (!session || !z.string().uuid().safeParse(deliverableId).success) return [];
  const { data: video } = await createAdminClient().from('deliverables').select('brief_id').eq('id', deliverableId).maybeSingle();
  const { data: brief } = video ? await createAdminClient().from('briefs').select('campaign_id').eq('id', video.brief_id).maybeSingle() : { data: null };
  if (!(await maySeeCampaign(session, brief?.campaign_id))) return [];
  const { data, error } = await createAdminClient().from('video_comments').select('*').eq('deliverable_id', deliverableId).order('created_at');
  return error ? [] : (data ?? []);
}
