import { describe, expect, it } from 'vitest';
import { buildCsp, makeNonce, sha256Source, summariseCspReport, type CspOptions } from './csp';

const base: CspOptions = {
  nonce: 'abc123',
  scriptHashes: ['sha256-AAAA'],
  supabaseOrigin: 'https://proj.supabase.co',
  dev: false,
  preview: false,
  https: true,
  reportUri: '/api/csp-report',
};

function directive(csp: string, name: string): string[] {
  const found = csp.split('; ').find((d) => d.split(' ')[0] === name);
  return found ? found.split(' ').slice(1) : [];
}

describe('buildCsp', () => {
  it('allows scripts by nonce and hash, never unsafe-inline', () => {
    const scripts = directive(buildCsp(base), 'script-src');
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).toContain("'sha256-AAAA'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it('keeps Vercel toolbar hosts off production', () => {
    expect(buildCsp(base)).not.toContain('vercel');
    const preview = buildCsp({ ...base, preview: true });
    expect(directive(preview, 'script-src')).toContain('https://vercel.live');
    expect(directive(preview, 'frame-src')).toContain('https://vercel.live');
    expect(directive(preview, 'connect-src')).toContain('https://vercel.live');
  });

  it('allows eval and websockets only in development', () => {
    const dev = buildCsp({ ...base, dev: true, https: false });
    expect(directive(dev, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(dev, 'connect-src')).toContain('ws:');
    expect(dev).not.toContain('upgrade-insecure-requests');
  });

  it('connects to Supabase over https and wss, and reports violations', () => {
    const csp = buildCsp(base);
    expect(directive(csp, 'connect-src')).toEqual(["'self'", 'https://proj.supabase.co', 'wss://proj.supabase.co']);
    expect(directive(csp, 'report-uri')).toEqual(['/api/csp-report']);
    expect(directive(csp, 'report-to')).toEqual(['csp']);
    expect(csp).toContain('upgrade-insecure-requests');
    expect(directive(csp, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(csp, 'object-src')).toEqual(["'none'"]);
  });

  it('leaves Supabase out when it is not configured', () => {
    const csp = buildCsp({ ...base, supabaseOrigin: '' });
    expect(directive(csp, 'connect-src')).toEqual(["'self'"]);
  });
});

describe('makeNonce', () => {
  it('is new every time', () => {
    const a = makeNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(makeNonce()).not.toBe(a);
  });
});

describe('sha256Source', () => {
  it('matches the CSP hash of the text', async () => {
    // printf 'alert(1)' | openssl dgst -sha256 -binary | base64
    expect(await sha256Source('alert(1)')).toBe('sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI=');
  });
});

describe('summariseCspReport', () => {
  it('reads the report-uri format and drops query strings', () => {
    const out = summariseCspReport({
      'csp-report': {
        'document-uri': 'https://ugc.example/reset-password?token=secret#x',
        'violated-directive': 'script-src-elem',
        'effective-directive': 'script-src-elem',
        'blocked-uri': 'https://evil.example/x.js?y=1',
      },
    });
    expect(out).toEqual([{ directive: 'script-src-elem', blocked: 'https://evil.example/x.js', page: 'https://ugc.example/reset-password' }]);
  });

  it('reads the Reporting API format and skips other report types', () => {
    const out = summariseCspReport([
      { type: 'deprecation', body: { message: 'x' } },
      { type: 'csp-violation', body: { effectiveDirective: 'script-src-elem', blockedURL: 'inline', documentURL: 'https://ugc.example/' } },
    ]);
    expect(out).toEqual([{ directive: 'script-src-elem', blocked: 'inline', page: 'https://ugc.example/' }]);
  });

  it('ignores junk and caps the count', () => {
    expect(summariseCspReport('nope')).toEqual([]);
    expect(summariseCspReport(null)).toEqual([]);
    const many = Array.from({ length: 50 }, () => ({ type: 'csp-violation', body: { effectiveDirective: 'img-src' } }));
    expect(summariseCspReport(many)).toHaveLength(10);
  });
});
