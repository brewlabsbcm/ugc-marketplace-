import { describe, expect, it } from 'vitest';
import { looksLike } from './fileSniff';

const blob = (bytes: number[] | string) => new Blob([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)]);

describe('looksLike', () => {
  it('accepts real file starts', async () => {
    expect(await looksLike(blob('%PDF-1.7 rest'), 'pdf')).toBe(true);
    expect(await looksLike(blob([0xff, 0xd8, 0xff, 0xe0]), 'jpg')).toBe(true);
    expect(await looksLike(blob([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), 'png')).toBe(true);
    expect(await looksLike(blob('RIFF\0\0\0\0WEBPVP8 '), 'webp')).toBe(true);
    expect(await looksLike(blob('\0\0\0\x18ftypheic\0\0'), 'heic')).toBe(true);
  });
  it('refuses a renamed file', async () => {
    expect(await looksLike(blob('<html><script>'), 'pdf')).toBe(false);
    expect(await looksLike(blob('%PDF-1.7'), 'jpg')).toBe(false);
    expect(await looksLike(blob(''), 'png')).toBe(false);
  });
});
