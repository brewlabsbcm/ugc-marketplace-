import { describe, expect, it } from 'vitest';
import { briefDetailsSchema, parseWholeNumber } from './brief';

describe('parseWholeNumber', () => {
  it('reads Indian-grouped rupee amounts and treats an empty box as not set', () => {
    expect(parseWholeNumber('₹1,50,000')).toBe(150000);
    expect(parseWholeNumber(' 5 ')).toBe(5);
    expect(parseWholeNumber('')).toBeNull();
  });
});

describe('briefDetailsSchema', () => {
  it('accepts whole counts and a budget, and defaults them to null', () => {
    expect(briefDetailsSchema.parse({ creatorsNeeded: 5, videosNeeded: 10, staticsNeeded: 3 })).toMatchObject({
      creatorsNeeded: 5,
      videosNeeded: 10,
      staticsNeeded: 3,
    });
    expect(briefDetailsSchema.parse({})).toMatchObject({ creatorsNeeded: null, videosNeeded: null, staticsNeeded: null });
  });

  it('rejects zero, fractions and text', () => {
    expect(briefDetailsSchema.safeParse({ creatorsNeeded: 0 }).success).toBe(false);
    expect(briefDetailsSchema.safeParse({ videosNeeded: 2.5 }).success).toBe(false);
    expect(briefDetailsSchema.safeParse({ staticsNeeded: parseWholeNumber('abc') }).success).toBe(false);
  });
});

describe('briefDetailsSchema messages', () => {
  it('names the field in the first error', () => {
    const result = briefDetailsSchema.safeParse({ staticsNeeded: parseWholeNumber('lots') });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toMatch(/^Statics per creator:/);
  });
});
