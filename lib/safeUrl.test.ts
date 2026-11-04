import { describe, expect, it } from 'vitest';
import { httpUrl, isHttpUrl, safeHref } from './safeUrl';

describe('isHttpUrl', () => {
  it('accepts http and https links', () => {
    expect(isHttpUrl('https://brand.com/product')).toBe(true);
    expect(isHttpUrl(' http://example.com ')).toBe(true);
  });

  it('rejects other schemes and non-links', () => {
    expect(isHttpUrl('javascript:alert(document.domain)')).toBe(false);
    expect(isHttpUrl('JavaScript:alert(1)')).toBe(false);
    expect(isHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isHttpUrl('vbscript:msgbox(1)')).toBe(false);
    expect(isHttpUrl('brand.com')).toBe(false);
    expect(isHttpUrl('')).toBe(false);
  });
});

describe('safeHref', () => {
  it('keeps http(s) links and paths on this site', () => {
    expect(safeHref('https://drive.google.com/file/d/1')).toBe('https://drive.google.com/file/d/1');
    expect(safeHref('/api/agreements/b/c/signed')).toBe('/api/agreements/b/c/signed');
  });

  it('drops scripts, other schemes and off-site path tricks', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref('  javascript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,hi')).toBeUndefined();
    expect(safeHref('//evil.example')).toBeUndefined();
    expect(safeHref('/\\evil.example')).toBeUndefined();
    expect(safeHref(null)).toBeUndefined();
  });
});

describe('httpUrl', () => {
  it('validates a form field', () => {
    const field = httpUrl('Paste a full link.');
    expect(field.safeParse('https://brand.com').success).toBe(true);
    expect(field.safeParse('javascript:alert(1)').success).toBe(false);
  });
});
