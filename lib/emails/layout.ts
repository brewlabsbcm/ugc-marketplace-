import { escapeHtml } from './escape';

/**
 * The one email layout, used by every template in lib/emails: the
 * blackcoffee network wordmark, a white card on warm off-white, the
 * greeting, the body, one button, and a plain footer. Light on purpose, so
 * it reads the same in Gmail, Outlook and on any phone, in light or dark
 * mode. Tables and inline styles only: that's what email clients render.
 * (Email can't use the site's CSS tokens; these colours mirror them.)
 */
export function emailLayout(options: { greeting?: string | null; body: string; cta?: { label: string; href: string } }): string {
  const greeting = options.greeting ? `<p style="margin:0 0 16px;font-size:15px;color:#3b322b;">Hi ${escapeHtml(options.greeting)},</p>` : '';
  const cta = options.cta ? emailButton(options.cta.label, options.cta.href) : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:0;background:#f3efe9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe9;">
  <tr><td align="center" style="padding:28px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
      <tr><td style="padding:0 6px 16px;font-family:Georgia,'Times New Roman',serif;font-size:19px;color:#1b1512;">blackcoffee <span style="color:#c2560f;">network</span></td></tr>
      <tr><td style="background:#ffffff;border:1px solid #e9e0d4;border-radius:16px;padding:30px 28px 28px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#3b322b;">
        ${greeting}
        ${options.body}
        ${cta}
        <p style="margin:28px 0 0;font-size:14px;color:#8a7f74;">The BCN team</p>
      </td></tr>
      <tr><td style="padding:18px 6px 0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#8a7f74;">blackcoffee network, by Blackcoffee Media LLP, Mumbai<!--bcn-footer--></td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export function emailButton(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr><td style="border-radius:10px;background:#1b1512;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 22px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#f6efe6;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a></td></tr></table>`;
}

export const p = (html: string, last = false) => `<p style="margin:0 0 ${last ? 0 : 16}px;">${html}</p>`;
