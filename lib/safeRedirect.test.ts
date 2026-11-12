import { describe, expect, it } from 'vitest';
import { safeNext } from './safeRedirect';
import { ROUTES } from './routes';

describe('safeNext', () => {
  it('keeps a path on this site', () => {
    expect(safeNext('/creator/briefs?tab=2#v')).toBe('/creator/briefs?tab=2#v');
  });
  it('refuses anything that could leave the site (audit M-5)', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\\/evil.example', '/\tevil', 'evil']) {
      expect(safeNext(bad)).toBe(ROUTES.creator.dashboard);
    }
  });
});
