import { escapeHtml } from './escape';
import { configuredSiteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Emails to creators only tell them something happened and send them to
 * their dashboard to act on it: the details (agreement, feedback, tracking,
 * script) live there, never in the email (DECISIONS.md 2026-11-12).
 */

function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
      <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 24px;">blackcoffee. UGC</p>
      <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
      ${bodyHtml}
      ${ctaHtml}
      <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">— BCN</p>
    </div>
  `;
}

export function applicationReceivedEmail(fullName: string) {
  return {
    subject: "We've received your creator application",
    html: wrap(
      fullName,
      `<p style="margin:0 0 16px;">We've received your application and our team will review your profile.</p>
       <p style="margin:0;">We'll email you when there's an update.</p>`
    ),
  };
}

export function approvedEmail(fullName: string, setupLink: string) {
  return {
    subject: "You're approved as a creator!",
    html: wrap(
      fullName,
      `<p style="margin:0 0 16px;">🎉 You're approved as a creator!</p>
       <p style="margin:0 0 24px;">Your creator account is now ready. Set your password to access your dashboard.</p>`,
      `<a href="${escapeHtml(setupLink)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Set up my account</a>`
    ),
  };
}

const dashboardButton = () =>
  `<a href="${escapeHtml(`${configuredSiteOrigin()}${ROUTES.creator.login}`)}" style="display:inline-block;margin-top:24px;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Log in to your dashboard</a>`;

/** One step in a campaign: what happened, and what to do on the dashboard. */
function campaignStep(fullName: string, subject: string, what: string, todo: string) {
  return {
    subject,
    html: wrap(fullName, `<p style="margin:0 0 12px;">${what}</p><p style="margin:0;">${todo}</p>`, dashboardButton()),
  };
}

const campaign = (briefTitle: string) => `<strong>${escapeHtml(briefTitle)}</strong>`;

export const shortlistedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    "You've been shortlisted for a new campaign",
    `You've been shortlisted for ${campaign(briefTitle)}.`,
    'Sign in to your dashboard to see the campaign details.'
  );

export const mouReadyEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your campaign agreement is ready to sign',
    `Your agreement for ${campaign(briefTitle)} is ready.`,
    'Sign in to your dashboard, open My campaigns, download it, sign it and upload the signed copy.'
  );

export const productShippedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your product has shipped',
    `Your product for ${campaign(briefTitle)} is on its way.`,
    'Sign in to your dashboard to track it.'
  );

export const scriptSharedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your script is ready',
    `Your script for ${campaign(briefTitle)} is ready.`,
    'Sign in to your dashboard to read it, shoot your video and upload it.'
  );

/** Video only: a script is never a review item. */
export const revisionRequestedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Changes requested on your video',
    `Changes have been requested on your video for ${campaign(briefTitle)}.`,
    'Sign in to your dashboard to see what to change and upload the new version.'
  );

export const videoApprovedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your video is approved',
    `Your video for ${campaign(briefTitle)} is approved. Nice work.`,
    'Sign in to your dashboard to see what’s next.'
  );

export const campaignCompletedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Campaign complete',
    `${campaign(briefTitle)} is complete. Thanks for the work on this one.`,
    'Sign in to your dashboard to check your payment details are up to date.'
  );

export const paymentCompletedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Payment sent',
    `Your payment for ${campaign(briefTitle)} has been sent.`,
    'Sign in to your dashboard to see your payments and find new work.'
  );
