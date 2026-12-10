import 'server-only';

/**
 * Cloudflare Turnstile check for public forms that send email (audit SV-08).
 * Off until both keys are set (TURNSTILE_SECRET_KEY here, and
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY in the browser), so nothing breaks before
 * the keys exist. System health lists it as a warning while it is off.
 */
export function captchaEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verifyCaptcha(token: string | undefined, ip: string): Promise<boolean> {
  if (!captchaEnabled()) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY ?? '', response: token });
    if (ip && ip !== 'unknown') body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, cache: 'no-store' });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    // Cloudflare unreachable: refuse, so a bot cannot use an outage to skip the check.
    return false;
  }
}
