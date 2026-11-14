import { escapeHtml } from './escape';
import { emailButton, emailLayout } from './layout';
import { configuredSiteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Emails to creators only tell them something happened and send them to
 * their dashboard to act on it: the details (agreement, feedback, tracking,
 * script) live there, never in the email (DECISIONS.md 2026-11-12).
 */

function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return emailLayout({ greeting: name, body: bodyHtml + ctaHtml });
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
    subject: "You're approved as a creator",
    html: wrap(
      fullName,
      `<p style="margin:0 0 16px;">You're approved as a blackcoffee network creator.</p>
       <p style="margin:0;">Set a password to open your creator portal. The link works once.</p>`,
      emailButton('Set my password', setupLink)
    ),
  };
}

const dashboardButton = () => emailButton('Open your portal', `${configuredSiteOrigin()}${ROUTES.login}`);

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
    'Log in to see the campaign details.'
  );

export const mouReadyEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your campaign agreement is ready to sign',
    `Your agreement for ${campaign(briefTitle)} is ready.`,
    'Log in, open My campaigns, download it, sign it and upload the signed copy.'
  );

export const productShippedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your product has shipped',
    `Your product for ${campaign(briefTitle)} is on its way.`,
    'Log in to track it.'
  );

export const scriptSharedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your script is ready',
    `Your script for ${campaign(briefTitle)} is ready.`,
    'Log in to read it, shoot your video and upload it.'
  );

/** Video only: a script is never a review item. */
export const revisionRequestedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Changes requested on your video',
    `Changes have been requested on your video for ${campaign(briefTitle)}.`,
    'Log in to see what to change and upload the new version.'
  );

export const videoApprovedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your video is approved',
    `Your video for ${campaign(briefTitle)} is approved. Nice work.`,
    'Log in to see what’s next.'
  );

export const campaignCompletedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Campaign complete',
    `${campaign(briefTitle)} is complete. Thanks for the work on this one.`,
    'Log in to check your payment details are up to date.'
  );

export const paymentCompletedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Payment sent',
    `Your payment for ${campaign(briefTitle)} has been sent.`,
    'Log in to see your payments and find new work.'
  );

export const messageFromBcnEmail = (fullName: string, briefTitle: string) =>
  campaignStep(fullName, 'BCN sent you a message', `BCN wrote to you about ${campaign(briefTitle)}.`, 'Log in and open My campaigns to read it and reply.');
