import { escapeHtml } from './escape';
import { emailButton, emailLayout } from './layout';
import { configuredSiteOrigin } from '@/lib/siteUrl';
import { ROUTES, brandBriefPath } from '@/lib/routes';

function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return emailLayout({ greeting: name, body: bodyHtml + ctaHtml });
}

/** Sent the moment a brand self-serve-signs-up (app/actions/brand-auth.ts:
 *  brandSignUp), the account itself is already active, same as a creator's
 *  approval email, but there's no password yet (same shape as creators: no
 *  password at signup, a link sets one up afterward). `setupLink` is a
 *  Supabase recovery link generated server-side, same mechanism as
 *  approvedEmail() in lib/emails/creator.ts. */
export function brandWelcomeEmail(companyName: string, setupLink: string) {
  return {
    subject: 'Your blackcoffee network account is ready',
    html: wrap(
      companyName,
      `<p style="margin:0;">BCN has set up your account. Set a password to log in. There you can follow your campaigns, approve what BCN sends you, comment on videos and ask for a new campaign.</p>`,
      emailButton('Set my password', setupLink)
    ),
  };
}

/** BCN sent a brand a link to choose a new password (Admin, the brand's page). */
export function brandResetEmail(companyName: string, resetLink: string) {
  return {
    subject: 'Set a new password for blackcoffee network',
    html: wrap(
      companyName,
      `<p style="margin:0;">BCN sent you this link to set a new password. It works once, for one hour. If you didn't ask for it, you can ignore this email.</p>`,
      emailButton('Set a new password', resetLink)
    ),
  };
}

/** BCN asks the brand to approve creators for a brief (only when BCN chooses to). */
export function brandCreatorApprovalEmail(companyName: string, briefTitle: string, names: string[]) {
  const who = names.length === 1 ? names[0] : `${names.length} creators`;
  return {
    subject: `${who} for ${briefTitle}: your approval`,
    html: wrap(
      companyName,
      `<p style="margin:0 0 12px;">BCN suggests ${names.map(escapeHtml).join(', ')} for <b>${escapeHtml(briefTitle)}</b>.</p>
       <p style="margin:0;">See their profiles, then approve or decline. BCN carries on once you've answered.</p>`,
      emailButton('See the profiles', `${configuredSiteOrigin()}${ROUTES.brand.approvals}`)
    ),
  };
}

/** A creator submitted a video: the brand can watch it and comment (BCN approves it). */
export function brandVideoSubmittedEmail(companyName: string, briefTitle: string, creatorName: string, briefId: string) {
  return {
    subject: `A video is in: ${briefTitle}`,
    html: wrap(
      companyName,
      `<p style="margin:0 0 12px;">${escapeHtml(creatorName)} submitted a video for <b>${escapeHtml(briefTitle)}</b>.</p>
       <p style="margin:0;">You can watch it now and leave comments. BCN checks it and approves it, and passes your comments to the creator.</p>`,
      emailButton('Watch and comment', `${configuredSiteOrigin()}${brandBriefPath(briefId)}?tab=videos`)
    ),
  };
}

/** A script is waiting for the brand (only on briefs where the brand approves scripts). */
export function brandScriptApprovalEmail(companyName: string, briefTitle: string, creatorName: string) {
  return {
    subject: `A script to approve: ${briefTitle}`,
    html: wrap(
      companyName,
      `<p style="margin:0 0 12px;">BCN wrote the script for ${escapeHtml(creatorName)} on <b>${escapeHtml(briefTitle)}</b>.</p>
       <p style="margin:0;">Read it, then approve it or say what to change. ${escapeHtml(creatorName)} starts once you approve.</p>`,
      emailButton('Read the script', `${configuredSiteOrigin()}${ROUTES.brand.approvals}`)
    ),
  };
}

/** Told when BCN pauses, resumes or cancels one of the brand's campaigns. */
export function brandCampaignStatusEmail(companyName: string, campaignName: string, what: 'paused' | 'resumed' | 'cancelled') {
  const line = {
    paused: `<b>${escapeHtml(campaignName)}</b> is on hold. Dates are frozen until it carries on.`,
    resumed: `<b>${escapeHtml(campaignName)}</b> has started again. Dates moved by the time it was on hold.`,
    cancelled: `<b>${escapeHtml(campaignName)}</b> has been cancelled.`,
  }[what];
  return {
    subject: `${campaignName}: ${what === 'paused' ? 'on hold' : what === 'resumed' ? 'started again' : 'cancelled'}`,
    html: wrap(companyName, `<p style="margin:0;">${line}</p>`, emailButton('Open your campaigns', `${configuredSiteOrigin()}${ROUTES.brand.campaigns}`)),
  };
}
