import { describe, expect, it } from 'vitest';
import { rowErrors } from './rowErrors';

describe('rowErrors', () => {
  it('handles a sparse error list (only the new row has an error)', () => {
    const list: Array<{ message: string } | undefined> = [];
    list[1] = { message: 'Handle is required.' };
    expect(rowErrors<{ message: string }>(list, (e) => e.message)).toEqual({ 1: 'Handle is required.' });
  });

  it('returns undefined when there is no row list', () => {
    expect(rowErrors(undefined, () => 'x')).toBeUndefined();
    expect(rowErrors({ message: 'Each platform only once.' }, () => 'x')).toBeUndefined();
  });
});

import { creatorApplicationSchema } from '@/lib/schemas/creator';

describe('social profiles in the creator application', () => {
  const base = (socialProfiles: unknown) =>
    creatorApplicationSchema.shape.socialProfiles.safeParse(socialProfiles);

  it('skips an added platform left blank', () => {
    const parsed = base([
      { platform: 'instagram', handle: '@tester', followerCount: 1000 },
      { platform: 'youtube', handle: '' },
    ]);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.map((r) => r.platform)).toEqual(['instagram']);
  });

  it('still requires Instagram and checks filled-in handles', () => {
    expect(base([{ platform: 'instagram', handle: '@' }]).success).toBe(false);
    expect(base([{ platform: 'instagram', handle: 'tester' }, { platform: 'x', handle: 'way too long for x handles' }]).success).toBe(false);
  });
});
