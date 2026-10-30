import { describe, expect, it } from 'vitest';
import { formatFollowers, samplePreview, socialProfileUrl } from './sampleLinks';

describe('samplePreview', () => {
  it('plays a video file inline', () => {
    expect(samplePreview('https://bcn.example/media/reels/ugc1.mp4')).toEqual({
      kind: 'video',
      src: 'https://bcn.example/media/reels/ugc1.mp4',
    });
  });

  it('embeds YouTube watch, short and youtu.be links', () => {
    expect(samplePreview('https://www.youtube.com/watch?v=abc123XYZ')).toMatchObject({
      kind: 'embed',
      src: 'https://www.youtube-nocookie.com/embed/abc123XYZ',
      shape: 'landscape',
    });
    expect(samplePreview('https://youtube.com/shorts/abc123XYZ')).toMatchObject({ shape: 'portrait' });
    expect(samplePreview('https://youtu.be/abc123XYZ')).toMatchObject({
      src: 'https://www.youtube-nocookie.com/embed/abc123XYZ',
    });
  });

  it('embeds Instagram posts and reels', () => {
    expect(samplePreview('https://www.instagram.com/reel/C1a2B3c4D5/?igsh=x')).toMatchObject({
      src: 'https://www.instagram.com/reel/C1a2B3c4D5/embed',
    });
    expect(samplePreview('https://instagram.com/p/C1a2B3c4D5/')).toMatchObject({
      src: 'https://www.instagram.com/p/C1a2B3c4D5/embed',
    });
  });

  it('previews Google Drive files', () => {
    expect(samplePreview('https://drive.google.com/file/d/1AbC_dEf/view?usp=sharing')).toMatchObject({
      src: 'https://drive.google.com/file/d/1AbC_dEf/preview',
    });
  });

  it('falls back to a link for anything else, including an Instagram profile', () => {
    expect(samplePreview('https://www.instagram.com/some.creator/')).toEqual({ kind: 'link', host: 'instagram.com' });
    expect(samplePreview('https://portfolio.example.com/work')).toEqual({ kind: 'link', host: 'portfolio.example.com' });
    expect(samplePreview('not a url')).toEqual({ kind: 'link', host: 'not a url' });
  });
});

describe('socialProfileUrl', () => {
  it('builds profile links from bare or @ handles', () => {
    expect(socialProfileUrl('instagram', '@aanya.tech')).toBe('https://www.instagram.com/aanya.tech');
    expect(socialProfileUrl('youtube', 'aanyatech')).toBe('https://www.youtube.com/@aanyatech');
  });

  it('keeps a pasted URL as it is', () => {
    expect(socialProfileUrl('instagram', 'https://instagram.com/x')).toBe('https://instagram.com/x');
  });

  it('has no profile URL for a website handle that is not a URL', () => {
    expect(socialProfileUrl('website', 'mysite')).toBeNull();
  });
});

describe('formatFollowers', () => {
  it('reads like a follower count', () => {
    expect(formatFollowers(950)).toBe('950');
    expect(formatFollowers(48200)).toBe('48.2K');
    expect(formatFollowers(12000)).toBe('12K');
    expect(formatFollowers(186000)).toBe('186K');
    expect(formatFollowers(1250000)).toBe('1.3M');
  });
});
