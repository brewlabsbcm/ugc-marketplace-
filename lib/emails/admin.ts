import { escapeHtml } from './escape';
import { emailLayout } from './layout';
function wrap(bodyHtml: string): string {
  return emailLayout({ body: bodyHtml });
}

/** Sent when an owner adds someone to the admin team (app/actions/staff.ts). */
export function staffInviteEmail(details: { name: string; invitedBy: string; roleLabel: string; link: string }) {
  return {
    subject: 'You have access to BCN admin',
    html: wrap(`
      <p style="margin:0 0 16px;">Hi ${escapeHtml(details.name)},</p>
      <p style="margin:0 0 16px;">${escapeHtml(details.invitedBy)} added you to the BCN admin as <strong>${escapeHtml(details.roleLabel)}</strong>. Set a password to sign in. The link works for 3 days.</p>
      <a href="${escapeHtml(details.link)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Set my password</a>
    `),
  };
}

export function staffResetEmail(details: { name: string; link: string }) {
  return {
    subject: 'Reset your BCN password',
    html: wrap(`
      <p style="margin:0 0 16px;">Hi ${escapeHtml(details.name)},</p>
      <p style="margin:0 0 16px;">Use the button to choose a new password. The link works once, for 3 days. Setting a new password signs you out everywhere.</p>
      <a href="${escapeHtml(details.link)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Choose a new password</a>
      <p style="margin:16px 0 0;font-size:14px;">If you did not ask for this, ignore this email. Your password has not changed.</p>
    `),
  };
}

/** The 6-digit code for signing in to admin (lib/admin/signIn.ts). */
export function adminLoginCodeEmail(details: { code: string; ip: string }) {
  return {
    // The code is never in the subject: subjects are kept in email logs and shown in previews.
    subject: 'Your BCN sign-in code',
    html: wrap(`
      <p style="margin:0 0 16px;">Your code for signing in to BCN admin:</p>
      <p style="margin:0 0 16px;font-size:32px;letter-spacing:0.2em;font-weight:600;">${escapeHtml(details.code)}</p>
      <p style="margin:0 0 16px;font-size:14px;">It works for 10 minutes. Requested from IP address ${escapeHtml(details.ip)}.</p>
      <p style="margin:0;">If you didn&rsquo;t just try to sign in, someone has your password: change it now and tell the team.</p>
    `),
  };
}

