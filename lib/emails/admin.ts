/** Same wrap shape as the other files in lib/emails, kept as its own copy
 *  like they are. */
function wrap(bodyHtml: string): string {
  return `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
      <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 24px;">blackcoffee. UGC</p>
      ${bodyHtml}
      <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">— BCN</p>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

/** The 6-digit code for signing in to admin (lib/admin/signIn.ts). */
export function adminLoginCodeEmail(details: { code: string; ip: string }) {
  return {
    subject: `${details.code} is your BCN admin sign-in code`,
    html: wrap(`
      <p style="margin:0 0 16px;">Your code for signing in to BCN admin:</p>
      <p style="margin:0 0 16px;font-size:32px;letter-spacing:0.2em;font-weight:600;">${escapeHtml(details.code)}</p>
      <p style="margin:0 0 16px;font-size:14px;">It works for 10 minutes. Requested from IP address ${escapeHtml(details.ip)}.</p>
      <p style="margin:0;">If you didn&rsquo;t just try to sign in, someone has your password: change it now and tell the team.</p>
    `),
  };
}

/** To every owner each time anyone signs in to admin (lib/admin/signIn.ts),
 *  so a sign-in nobody made is noticed. Owners only: not on Slack, where
 *  the internal team would see IP addresses. */
export function adminSignInAlertEmail(details: { who: string; at: Date; ip: string; userAgent: string }) {
  const when = details.at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  return {
    subject: `Admin sign-in: ${details.who}`,
    html: wrap(`
      <p style="margin:0 0 16px;"><strong>${escapeHtml(details.who)}</strong> just signed in to BCN admin.</p>
      <p style="margin:0 0 4px;font-size:14px;"><strong>When:</strong> ${escapeHtml(when)} IST</p>
      <p style="margin:0 0 4px;font-size:14px;"><strong>IP address:</strong> ${escapeHtml(details.ip)}</p>
      <p style="margin:0 0 24px;font-size:14px;"><strong>Browser:</strong> ${escapeHtml(details.userAgent.slice(0, 200))}</p>
      <p style="margin:0;">If this wasn&rsquo;t them, change that password now (or remove them in Admin &rarr; Team) and tell the other owners.</p>
    `),
  };
}

