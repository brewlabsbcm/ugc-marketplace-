import { escapeHtml } from './escape';
import { emailButton, emailLayout } from './layout';
import { configuredSiteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';
import { workSum, workText, workTotal, type PaidWork } from '@/lib/pieces';

/**
 * Emails to creators only tell them something happened and send them to
 * their dashboard to act on it: the details (agreement, feedback, tracking,
 * script) live there, never in the email (DECISIONS.md 2026-11-12).
 */

function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return emailLayout({ greeting: name, body: bodyHtml + ctaHtml });
}

/** The 6-digit code that proves a creator owns their email before the account exists. */
export function applicationCodeEmail(firstName: string, code: string) {
  return {
    // The code is never in the subject.
    subject: 'Your BCN verification code',
    html: wrap(
      firstName,
      `<p style="margin:0 0 16px;">Your code to finish your BCN application:</p>
       <p style="margin:0 0 16px;font-size:32px;letter-spacing:0.2em;font-weight:600;">${code}</p>
       <p style="margin:0;font-size:14px;">It works for 10 minutes. If you did not apply, ignore this email.</p>`
    ),
  };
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

export function creatorResetEmail(fullName: string, resetLink: string) {
  return {
    subject: 'Set a new password for blackcoffee network',
    html: wrap(
      fullName,
      `<p style="margin:0;">Use this link to set a new password. It works once, for one hour. If you didn't ask for it, you can ignore this email.</p>`,
      emailButton('Set a new password', resetLink)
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

export const mouReadyEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Your campaign agreement is ready to sign',
    `Your agreement for ${campaign(briefTitle)} is ready.`,
    'Log in, open My work, download it, sign it and upload the signed copy.'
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

/** `what` is "video", "static", "Video 2" or "Static 1". */
export const revisionRequestedEmail = (fullName: string, briefTitle: string, what = 'video') =>
  campaignStep(
    fullName,
    `Changes requested on your ${what}`,
    `BCN has asked for changes on your ${what} for ${campaign(briefTitle)}.`,
    'Log in to read the note and send the new version.'
  );

export const videoApprovedEmail = (fullName: string, briefTitle: string, what = 'video') =>
  campaignStep(fullName, `Your ${what} is approved`, `Your ${what} for ${campaign(briefTitle)} is approved.`, 'Log in to see what’s next.');

export const campaignPausedEmail = (fullName: string, name: string) =>
  campaignStep(
    fullName,
    'A campaign is on hold',
    `${campaign(name)} is on hold. Please hold off on it until BCN tells you it carries on. Nothing you've already done is lost.`,
    'Log in to see the details.'
  );

export const campaignResumedEmail = (fullName: string, name: string) =>
  campaignStep(fullName, 'A campaign is back on', `${campaign(name)} carries on. Any offer deadline moved by the time it was on hold.`, 'Log in to pick up where you left off.');

/** BCN ended a creator's work on a campaign: what happened and what they are owed. Never BCN's own reason. */
export const droppedEmail = (fullName: string, name: string, amount: number) =>
  campaignStep(
    fullName,
    'Your work on a campaign has ended',
    `Your work on ${campaign(name)} has ended, and you don’t need to send anything more.`,
    amount > 0 ? `BCN will pay you ₹${amount.toLocaleString('en-IN')} for it. You don’t need to send an invoice.` : 'Write to brew@blackcoffee.media if you have a question.'
  );

export const settlementPaidEmail = (fullName: string, name: string, amount: number, paidOn: string, reference: string) =>
  campaignStep(fullName, `Payment sent: ₹${amount.toLocaleString('en-IN')}`, `BCN has paid ₹${amount.toLocaleString('en-IN')} for ${campaign(name)} on ${escapeHtml(paidOn)}, UTR ${escapeHtml(reference)}.`, 'Bank transfers can take up to a day to show.');

/** BCN went with other creators. Sent once per application, never with a reason. */
export function applicationDeclinedEmail(fullName: string, briefTitle: string) {
  return {
    subject: `About your application for ${briefTitle}`,
    html: wrap(
      fullName,
      `<p style="margin:0 0 12px;">Thank you for applying to ${campaign(briefTitle)}. BCN has gone with other creators for this one.</p>
       <p style="margin:0;">New briefs are posted under Find work.</p>`,
      emailButton('Find work', `${configuredSiteOrigin()}${ROUTES.creator.opportunities}`)
    ),
  };
}

/** Reminders, sent by the daily job (lib/data/reminders.ts). Each subject is unique per kind, so a reminder is sent once. */
export const offerClosingEmail = (fullName: string, briefTitle: string, closes: string) => ({
  subject: `Reminder: your offer for ${briefTitle} closes soon`,
  html: wrap(fullName, `<p style="margin:0;">Your offer for ${campaign(briefTitle)} closes ${escapeHtml(closes)}. Accept it, suggest a different fee or decline before then.</p>`, offerButton()),
});

export const agreementReminderEmail = (fullName: string, briefTitle: string) =>
  campaignStep(fullName, `Reminder: sign your agreement for ${briefTitle}`, `Your agreement for ${campaign(briefTitle)} is waiting for your signature.`, 'Log in, open My work, sign it and send back the signed copy. Your script follows once BCN accepts it.');

export const workDueEmail = (fullName: string, briefTitle: string, due: string, overdue: boolean) =>
  campaignStep(
    fullName,
    overdue ? `Your work for ${briefTitle} is overdue` : `Your work for ${briefTitle} is due tomorrow`,
    overdue ? `Your work for ${campaign(briefTitle)} was due on ${escapeHtml(due)}.` : `Your work for ${campaign(briefTitle)} is due on ${escapeHtml(due)}.`,
    overdue ? 'Send it as soon as you can, or reply to tell BCN when it will be ready.' : 'Log in to send it.'
  );

export const campaignCompletedEmail = (fullName: string, briefTitle: string) =>
  campaignStep(
    fullName,
    'Campaign complete',
    `${campaign(briefTitle)} is complete. Thanks for the work on this one.`,
    'Log in to check your payment details are up to date.'
  );

export const messageFromBcnEmail = (fullName: string, briefTitle: string) =>
  campaignStep(fullName, 'BCN sent you a message', `BCN wrote to you about ${campaign(briefTitle)}.`, 'Log in and open My work to read it and reply.');

// ---------------------------------------------------------------------------
// Offers, invoices and payments (migration 0057). Same rule as above: say
// what happened, send them to the portal to act.
// ---------------------------------------------------------------------------

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const offerButton = () => emailButton('See the offer', `${configuredSiteOrigin()}${ROUTES.creator.offers}`);

/** BCN offers a creator videos at a fee, with a deadline. */
export function offerEmail(fullName: string, o: { brand: string; brief: string; work: PaidWork; answerBy: string; negotiable: boolean }) {
  return {
    subject: `An offer for ${o.brand}: ${inr(workTotal(o.work))}`,
    html: wrap(
      fullName,
      `<p style="margin:0 0 12px;">BCN would like ${workText(o.work)} from you for ${campaign(o.brief)} by ${escapeHtml(o.brand)}: ${inr(workTotal(o.work))} in all (${workSum(o.work)}).</p>
       <p style="margin:0;">Answer by ${escapeHtml(o.answerBy)}. ${o.negotiable ? 'You can accept, decline, or suggest a different fee with a reason.' : 'The fee is fixed: accept or decline.'}</p>`,
      offerButton()
    ),
  };
}

/** An offer ran out of time: said to the creator, and the slot opens again. */
export function offerExpiredEmail(fullName: string, o: { brief: string }) {
  return {
    subject: 'An offer has expired',
    html: wrap(fullName, `<p style="margin:0;">The offer for ${campaign(o.brief)} was not answered within 48 hours, so it has closed and the place has gone back to BCN. If you are still keen, reply to this email and BCN can offer it again.</p>`, ''),
  };
}

/** BCN's answer to a fee the creator suggested. */
export function offerAnsweredEmail(fullName: string, o: { brief: string; outcome: 'accepted' | 'countered' | 'kept' | 'withdrawn'; work: PaidWork; final: boolean }) {
  const total = inr(workTotal(o.work));
  const what = {
    accepted: `BCN accepted your fee for ${campaign(o.brief)}: ${total}.`,
    countered: `BCN answered your fee for ${campaign(o.brief)} with ${total}${o.final ? ', as its final offer' : ''} (${workSum(o.work)}).`,
    kept: `BCN is keeping its offer for ${campaign(o.brief)} at ${total}, as its final offer.`,
    withdrawn: `BCN has withdrawn its offer for ${campaign(o.brief)}. Thanks for your time.`,
  }[o.outcome];
  return {
    subject: o.outcome === 'withdrawn' ? 'An offer was withdrawn' : `BCN answered your fee: ${total}`,
    html: wrap(fullName, `<p style="margin:0;">${what}</p>`, o.outcome === 'withdrawn' ? '' : offerButton()),
  };
}

/** Every video a creator owes in a campaign is approved. If their payment
 *  and tax details are complete the invoice is ready; otherwise it says
 *  what to add first. */
export function readyToInvoiceEmail(fullName: string, campaignName: string, total: number, detailsComplete = true) {
  const origin = configuredSiteOrigin();
  return {
    subject: detailsComplete ? `You can invoice for ${campaignName}` : `All your work for ${campaignName} is approved`,
    html: detailsComplete
      ? wrap(
          fullName,
          `<p style="margin:0;">All your work for ${campaign(campaignName)} is approved. Your invoice for ${inr(total)} is made and ready to check and send.</p>`,
          emailButton('Check and send', `${origin}${ROUTES.creator.invoices}`)
        )
      : wrap(
          fullName,
          `<p style="margin:0 0 12px;">All your work for ${campaign(campaignName)} is approved. Your invoice will be for ${inr(total)}.</p>
           <p style="margin:0;">Before you can send it, add your bank account, legal name, PAN and billing address under Payment and tax.</p>`,
          emailButton('Add your details', `${origin}${ROUTES.creator.profile}?tab=bank`)
        ),
  };
}

export function invoiceReturnedEmail(fullName: string, campaignName: string, reason: string) {
  return {
    subject: 'Your invoice was sent back',
    html: wrap(
      fullName,
      `<p style="margin:0 0 12px;">BCN sent back your invoice for ${campaign(campaignName)}: ${escapeHtml(reason)}</p>
       <p style="margin:0;">Fix it in your portal and send it again.</p>`,
      emailButton('Fix and resend', `${configuredSiteOrigin()}${ROUTES.creator.invoices}`)
    ),
  };
}

export function invoicePaidEmail(fullName: string, o: { campaign: string; number: string; amount: number; paidOn: string; reference: string | null }) {
  return {
    subject: `Payment sent: ${inr(o.amount)}`,
    html: wrap(
      fullName,
      `<p style="margin:0 0 12px;">We've paid invoice ${escapeHtml(o.number)} for ${campaign(o.campaign)}: ${inr(o.amount)} on ${escapeHtml(o.paidOn)}${o.reference ? `, UTR ${escapeHtml(o.reference)}` : ''}.</p>
       <p style="margin:0;">Bank transfers can take up to a day to show.</p>`
    ),
  };
}

/** A short notice about one piece of work: what happened, what to do. */
export const workNoticeEmail = (fullName: string, subject: string, briefTitle: string, what: string, todo: string) =>
  campaignStep(fullName, subject, `${escapeHtml(what)} (${campaign(briefTitle)})`, escapeHtml(todo));

export function applicationRejectedEmail(fullName: string) {
  return {
    subject: 'About your creator application',
    html: wrap(
      fullName,
      `<p style="margin:0 0 16px;">Thank you for applying to blackcoffee network. We are not able to take your profile on right now.</p>
       <p style="margin:0;">This is not a judgement of your work. You are welcome to apply again later.</p>`
    ),
  };
}
