/**
 * Whether a file's first bytes match the type it claims (audit L-4). The
 * browser reports a file's type from its name, so a renamed file would
 * otherwise be stored as a PDF or a photo.
 */
export async function looksLike(file: Blob, ext: string): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  switch (ext) {
    case 'pdf':
      return ascii(0, 5) === '%PDF-';
    case 'jpg':
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case 'png':
      return b[0] === 0x89 && ascii(1, 4) === 'PNG';
    case 'webp':
      return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
    case 'heic':
      // ISO media file: "ftyp" then a HEIF brand.
      return ascii(4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(ascii(8, 12));
    default:
      return false;
  }
}
