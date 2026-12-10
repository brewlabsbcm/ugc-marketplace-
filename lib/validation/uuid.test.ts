import { describe, expect, it } from 'vitest';
import { isUuid } from './uuid';

describe('isUuid', () => {
  it('accepts a uuid and nothing else', () => {
    expect(isUuid('aaaaaaaa-0000-4000-8000-000000000011')).toBe(true);
    expect(isUuid('me')).toBe(false);
    expect(isUuid("x' or 1=1 --")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});
