import { escapeHtml } from './escape';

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

export function inReviewEmail(fullName: string) {
  return {
    subject: 'Your creator application is being reviewed',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your creator application is currently being reviewed. We'll email you again as soon as there's a decision.</p>`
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

export function rejectedEmail(fullName: string) {
  return {
    subject: 'Update on your creator application',
    html: wrap(
      fullName,
      `<p style="margin:0;">Thanks for applying. Unfortunately, we're unable to onboard you at this time.</p>`
    ),
  };
}

export function shortlistedEmail(fullName: string, briefTitle: string) {
  return {
    subject: "You've been shortlisted for a new campaign",
    html: wrap(
      fullName,
      `<p style="margin:0;">You've been shortlisted for <strong>${escapeHtml(briefTitle)}</strong>. Log in to your dashboard to see the details.</p>`
    ),
  };
}

export function mouReadyEmail(fullName: string, briefTitle: string, mouLink: string | null) {
  return {
    subject: 'Your campaign agreement is ready to sign',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your campaign agreement for <strong>${escapeHtml(briefTitle)}</strong> is ready. Log in, open My campaigns, download it, sign it and upload the signed copy. Your script unlocks once BCN accepts it.</p>`,
      mouLink
        ? `<a href="${escapeHtml(mouLink)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">View the agreement</a>`
        : ''
    ),
  };
}

export function signedAgreementAgainEmail(fullName: string, briefTitle: string, note: string) {
  return {
    subject: 'Please upload your signed agreement again',
    html: wrap(
      fullName,
      `<p style="margin:0;">BCN needs a new signed copy of your agreement for <strong>${escapeHtml(briefTitle)}</strong>: ${escapeHtml(note)}</p><p style="margin:12px 0 0;">Log in, open My campaigns and upload it again.</p>`
    ),
  };
}

/** To the BCN team when a creator uploads a signed agreement. */
export function signedAgreementUploadedNotifyEmail(creatorName: string, briefTitle: string) {
  return {
    subject: `Signed agreement to check — ${creatorName}`,
    html: wrap(
      'team',
      `<p style="margin:0;"><strong>${escapeHtml(creatorName)}</strong> uploaded their signed agreement for <strong>${escapeHtml(briefTitle)}</strong>. Open the brief in admin to check it and accept it, or ask for a new copy.</p>`
    ),
  };
}

export function productShippedEmail(fullName: string, briefTitle: string, tracking: string | null) {
  return {
    subject: 'Your product has shipped',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your product for <strong>${escapeHtml(briefTitle)}</strong> is on its way.${tracking ? ` Tracking: ${escapeHtml(tracking)}.` : ''}</p>`
    ),
  };
}

export function scriptSharedEmail(fullName: string, briefTitle: string) {
  return {
    subject: 'Your script is ready',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your script for <strong>${escapeHtml(briefTitle)}</strong> is ready — log in to read it.</p>`
    ),
  };
}

/** Video only — a script is never a review item, so there's no script
 *  revision to request (see app/actions/brief.ts's adminReviewDeliverable,
 *  which can't touch a script row at all). */
export function revisionRequestedEmail(fullName: string, briefTitle: string, feedback: string | null) {
  return {
    subject: 'Revisions requested on your video',
    html: wrap(
      fullName,
      `<p style="margin:0 0 16px;">Revisions have been requested on your video for <strong>${escapeHtml(briefTitle)}</strong>.</p>
       ${feedback ? `<p style="margin:0;color:#555;">"${escapeHtml(feedback)}"</p>` : ''}`
    ),
  };
}

export function videoApprovedEmail(fullName: string, briefTitle: string) {
  return {
    subject: 'Your video is approved',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your video for <strong>${escapeHtml(briefTitle)}</strong> is approved. Nice work.</p>`
    ),
  };
}

export function campaignCompletedEmail(fullName: string, briefTitle: string) {
  return {
    subject: 'Campaign complete',
    html: wrap(
      fullName,
      `<p style="margin:0;"><strong>${escapeHtml(briefTitle)}</strong> is complete. Thanks for the work on this one.</p>`
    ),
  };
}

export function paymentCompletedEmail(fullName: string, briefTitle: string) {
  return {
    subject: 'Payment sent',
    html: wrap(
      fullName,
      `<p style="margin:0;">Your payment for <strong>${escapeHtml(briefTitle)}</strong> has been sent. That wraps up this campaign — thanks again for the work.</p>`
    ),
  };
}
