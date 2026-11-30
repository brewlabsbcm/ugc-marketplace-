import { beforeEach, describe, expect, it, vi } from 'vitest';

// Sileo draws toasts in the browser; here we only check what lib/toast.ts
// asks it to show.
const calls: { kind: string; opts: Record<string, unknown> }[] = [];
vi.mock('sileo', () => ({
  sileo: {
    success: (opts: Record<string, unknown>) => calls.push({ kind: 'success', opts }),
    error: (opts: Record<string, unknown>) => calls.push({ kind: 'error', opts }),
    warning: (opts: Record<string, unknown>) => calls.push({ kind: 'warning', opts }),
    info: (opts: Record<string, unknown>) => calls.push({ kind: 'info', opts }),
  },
}));

const { toast, isNextRedirect } = await import('./toast');

describe('toast', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('shows a success with the action’s own message', () => {
    expect(toast.result({ ok: true, message: 'Profile saved.' })).toBe(true);
    expect(calls).toEqual([{ kind: 'success', opts: { title: 'Profile saved.' } }]);
  });

  it('lets the caller word the success instead', () => {
    toast.result({ ok: true, message: 'Saved.' }, 'Draft saved');
    expect(calls[0]).toEqual({ kind: 'success', opts: { title: 'Draft saved' } });
  });

  it('shows a failure with the action’s message, and keeps it up longer', () => {
    expect(toast.result({ ok: false, message: 'Your session has ended.' })).toBe(false);
    expect(calls[0].kind).toBe('error');
    expect(calls[0].opts.title).toBe('Your session has ended.');
    expect(calls[0].opts.duration).toBe(7000);
  });

  it('puts a long message in the description under a short title, so it is never drawn outside the toast', () => {
    const long = 'A creator joins a brief when they accept an offer. Send one from the campaign: Briefs, Add creators.';
    toast.result({ ok: false, message: long });
    expect(calls[0].opts.title).toBe('That didn’t work');
    expect(calls[0].opts.description).toBe(long);
    toast.result({ ok: true, message: long });
    expect(calls[1].opts).toEqual({ title: 'Done', description: long });
  });

  it('never shows an empty failure', () => {
    toast.result({ ok: false, message: '' });
    expect(calls[0].opts.title).toBeTruthy();
  });

  it('action(): returns the result and toasts it', async () => {
    const result = await toast.action(async () => ({ ok: true, message: 'Sent to BCN.' }));
    expect(result).toEqual({ ok: true, message: 'Sent to BCN.' });
    expect(calls[0]).toEqual({ kind: 'success', opts: { title: 'Sent to BCN.' } });
  });

  it('action(): a dropped connection becomes “nothing was saved”, not a crash', async () => {
    const result = await toast.action(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(result).toBeNull();
    expect(calls[0].kind).toBe('error');
    expect(String(calls[0].opts.description)).toMatch(/Nothing was saved|connection/);
  });

  it('action(): lets a redirect from the server through untouched', async () => {
    const redirect = Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/login;307;' });
    await expect(toast.action(async () => Promise.reject(redirect))).rejects.toBe(redirect);
    expect(calls).toHaveLength(0);
  });

  it('recognises Next’s redirect and not-found signals', () => {
    expect(isNextRedirect({ digest: 'NEXT_REDIRECT;push;/x;307;' })).toBe(true);
    expect(isNextRedirect({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' })).toBe(true);
    expect(isNextRedirect(new Error('boom'))).toBe(false);
    expect(isNextRedirect(null)).toBe(false);
  });
});
