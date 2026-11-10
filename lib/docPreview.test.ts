import { describe, expect, it } from 'vitest';
import { documentEmbed, findDocLinks } from './docPreview';

describe('documentEmbed', () => {
  it('previews Google Docs, Sheets and Slides', () => {
    expect(documentEmbed('https://docs.google.com/document/d/abc_123-x/edit?usp=sharing')).toEqual({
      src: 'https://docs.google.com/document/d/abc_123-x/preview',
      host: 'Google Doc',
    });
    expect(documentEmbed('https://docs.google.com/spreadsheets/d/S1/edit#gid=0')?.src).toBe(
      'https://docs.google.com/spreadsheets/d/S1/preview'
    );
    expect(documentEmbed('https://docs.google.com/presentation/d/P1/edit')?.host).toBe('Google Slides');
  });

  it('previews Drive files and folders', () => {
    expect(documentEmbed('https://drive.google.com/file/d/F1/view?usp=drive_link')?.src).toBe(
      'https://drive.google.com/file/d/F1/preview'
    );
    expect(documentEmbed('https://drive.google.com/open?id=F2')?.src).toBe('https://drive.google.com/file/d/F2/preview');
    expect(documentEmbed('https://drive.google.com/drive/folders/D1?usp=sharing')?.src).toBe(
      'https://drive.google.com/embeddedfolderview?id=D1#list'
    );
  });

  it('shows a PDF as it is, and nothing else', () => {
    expect(documentEmbed('https://brand.com/files/script.pdf')?.src).toBe('https://brand.com/files/script.pdf');
    expect(documentEmbed('https://notion.so/some-page')).toBeNull();
    expect(documentEmbed('javascript:alert(1)')).toBeNull();
    expect(documentEmbed('not a link')).toBeNull();
  });
});

describe('findDocLinks', () => {
  it('finds each link with its label, as the Mastersheet import wrote them', () => {
    const links = findDocLinks(
      'Script: https://docs.google.com/document/d/A/edit\nFinal script: https://docs.google.com/document/d/B/edit.'
    );
    expect(links.map((l) => [l.label, l.url, l.embed])).toEqual([
      ['Script', 'https://docs.google.com/document/d/A/edit', 'https://docs.google.com/document/d/A/preview'],
      ['Final script', 'https://docs.google.com/document/d/B/edit', 'https://docs.google.com/document/d/B/preview'],
    ]);
  });

  it('keeps links it cannot preview, and finds none in plain text', () => {
    expect(findDocLinks('https://notion.so/page')).toEqual([
      { url: 'https://notion.so/page', label: null, embed: null, host: 'notion.so' },
    ]);
    expect(findDocLinks('Open with the product, then say the price.')).toEqual([]);
  });
});
