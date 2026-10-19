-- ============================================================================
-- Richer brief fields for the Opportunities card/detail view: deliverables,
-- estimated pay, content format, deadline, required platform. Applies to
-- both admin-created and brand-submitted briefs — same table, same review
-- gate as everything else added in 0025/0026.
--
-- Also closes a real gap: the "creator reads open briefs" policy (0025)
-- only checked open_for_applications, never review_status. Nothing in the
-- app UI sets open_for_applications=true before approving a brand-submitted
-- brief, but RLS — not the UI — is this app's actual boundary throughout,
-- so a brief left open_for_applications=true while still pending/declined
-- was a real, if theoretical, path for an unapproved brand brief to leak to
-- creators. Replaced to require both.
-- ============================================================================

create type content_format as enum ('reel', 'story', 'static_post', 'youtube_short', 'long_form_video', 'other');

alter table briefs
  add column deliverables text,
  add column estimated_pay text,
  add column content_format content_format,
  add column deadline date,
  add column required_platform social_platform;

drop policy "creator reads open briefs" on briefs;

create policy "creator reads open briefs"
  on briefs for select
  using (open_for_applications = true and review_status = 'approved');
