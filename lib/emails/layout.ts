import { escapeHtml } from './escape';

/**
 * The one email layout: the product name, a greeting, the body, an
 * optional button, and the sign-off. Every template in lib/emails uses it,
 * so the name and sign-off can't drift between emails again.
 */
export function emailLayout(options: { greeting?: string | null; body: string; cta?: { label: string; href: string } }): string {
  const greeting = options.greeting ? `<p style="margin:0 0 16px;">Hi ${escapeHtml(options.greeting)},</p>` : '';
  const cta = options.cta ? emailButton(options.cta.label, options.cta.href) : '';
  return `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;line-height:1.55;">
      <p style="font-size:13px;letter-spacing:0.04em;color:#8a8a8a;margin:0 0 24px;">blackcoffee network</p>
      ${greeting}
      ${options.body}
      ${cta}
      <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">The BCN team</p>
    </div>
  `;
}

export function emailButton(label: string, href: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;margin-top:24px;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">${escapeHtml(label)}</a>`;
}

export const p = (html: string, last = false) => `<p style="margin:0 0 ${last ? 0 : 16}px;">${html}</p>`;
