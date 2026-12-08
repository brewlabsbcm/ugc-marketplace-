// Markdown to Word converter used for the audit reports.
// Usage: node md2docx.mjs <out.docx> <title> <subtitle> <spec.json>
// spec.json: [{ "file": "path.md", "legacy": false, "pageBreak": true, "banner": "text" }, ...]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('C:/Users/dhruv/AppData/Local/Temp/claude/s/727987089028/scratchpad/docgen/package.json');
const docx = require('docx');
const { marked } = require('marked');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, HeadingLevel, WidthType,
  ShadingType, AlignmentType, LevelFormat, Footer, PageNumber, PageOrientation, BorderStyle, PageBreak,
} = docx;

const [, , outFile, title, subtitle, specFile] = process.argv;
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));

const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 1008;       // A4 landscape
const CONTENT_W = PAGE_H - 2 * MARGIN;                      // after the orientation swap
const MAX_IMG_PX = 960;
const FONT = 'Calibri';
const HEADS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

let listCounter = 0;
const numberingConfigs = [];
function newOrderedRef() {
  const ref = 'ol' + (++listCounter);
  numberingConfigs.push({
    reference: ref,
    levels: [0, 1, 2].map((l) => ({
      level: l, format: LevelFormat.DECIMAL, text: `%${l + 1}.`, alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 540 + l * 360, hanging: 360 } } },
    })),
  });
  return ref;
}

function stripTags(s) { return s.replace(/<[^>]+>/g, ''); }
function decode(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
}

// ---- inline
function inline(tokens, base = {}, dir = '.') {
  const runs = [];
  for (const t of tokens || []) {
    switch (t.type) {
      case 'text':
        if (t.tokens && t.tokens.length) runs.push(...inline(t.tokens, base, dir));
        else runs.push(new TextRun({ text: decode(t.text), font: FONT, ...base }));
        break;
      case 'strong': runs.push(...inline(t.tokens, { ...base, bold: true }, dir)); break;
      case 'em': runs.push(...inline(t.tokens, { ...base, italics: true }, dir)); break;
      case 'del': runs.push(...inline(t.tokens, { ...base, strike: true }, dir)); break;
      case 'codespan':
        runs.push(new TextRun({ text: decode(t.text), font: 'Consolas', size: (base.size || 21) - 2, shading: { type: ShadingType.CLEAR, fill: 'EEEEEE', color: 'auto' }, ...Object.fromEntries(Object.entries(base).filter(([k]) => k !== 'size')) }));
        break;
      case 'link': runs.push(...inline(t.tokens, { ...base, color: '1D5FA8' }, dir)); break;
      case 'br': runs.push(new TextRun({ break: 1 })); break;
      case 'image': break;   // handled at block level
      case 'escape': runs.push(new TextRun({ text: t.text, font: FONT, ...base })); break;
      case 'html': { const x = decode(stripTags(t.text)); if (x.trim()) runs.push(new TextRun({ text: x, font: FONT, ...base })); break; }
      default: if (t.raw) runs.push(new TextRun({ text: decode(t.raw), font: FONT, ...base }));
    }
  }
  return runs;
}

function imageParagraphs(tokens, dir) {
  const out = [];
  for (const t of tokens || []) {
    if (t.type === 'image') {
      const f = path.resolve(dir, decodeURI(t.href));
      if (!fs.existsSync(f)) { out.push(new Paragraph({ children: [new TextRun({ text: `[missing image ${t.href}]`, font: FONT, color: 'B3261E' })] })); continue; }
      const { w, h, data } = pngSize(f);
      const cssW = w / 2, cssH = h / 2;
      const scale = Math.min(1, MAX_IMG_PX / cssW);
      out.push(new Paragraph({
        spacing: { before: 80, after: 120 }, keepNext: false,
        children: [new ImageRun({ type: 'png', data, transformation: { width: Math.round(cssW * scale), height: Math.round(cssH * scale) }, altText: { title: t.text || 'diagram', description: t.text || 'diagram', name: path.basename(f) } })],
      }));
    }
  }
  return out;
}

// ---- blocks
function listBlock(tok, dir, level = 0, ref = null) {
  const out = [];
  const ordered = tok.ordered;
  const oref = ordered ? (ref || newOrderedRef()) : null;
  for (const item of tok.items) {
    const kids = item.tokens || [];
    let first = true;
    for (const k of kids) {
      if (k.type === 'text' || k.type === 'paragraph') {
        const runs = inline(k.tokens || [{ type: 'text', text: k.text }], { size: 21 }, dir);
        out.push(new Paragraph({
          children: runs, spacing: { after: 40 },
          ...(first ? (ordered ? { numbering: { reference: oref, level: Math.min(level, 2) } } : { bullet: { level: Math.min(level, 2) } }) : { indent: { left: 540 + level * 360 } }),
        }));
        out.push(...imageParagraphs(k.tokens, dir));
        first = false;
      } else if (k.type === 'list') {
        out.push(...listBlock(k, dir, level + 1, null));
      } else {
        out.push(...block(k, dir, 0));
      }
    }
  }
  return out;
}

function cellText(tokens, dir, header) {
  return inline(tokens, { size: 17, bold: header }, dir);
}

function tableBlock(tok, dir) {
  const ncol = tok.header.length;
  const rowsText = [tok.header.map((c) => c.text), ...tok.rows.map((r) => r.map((c) => c.text))];
  const weights = [];
  for (let c = 0; c < ncol; c++) {
    const lens = rowsText.map((r) => (r[c] || '').length);
    const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
    const mx = Math.max(...lens);
    weights.push(Math.min(60, Math.max(6, avg * 0.6 + Math.min(mx, 60) * 0.4)));
  }
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.max(700, Math.floor((w / total) * CONTENT_W)));
  const sumW = widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += CONTENT_W - sumW;
  const border = { style: BorderStyle.SINGLE, size: 4, color: '999999' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const mk = (cell, i, header) => new TableCell({
    borders, width: { size: widths[i], type: WidthType.DXA },
    shading: header ? { type: ShadingType.CLEAR, fill: 'E6E1D4', color: 'auto' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ children: cellText(cell.tokens, dir, header), spacing: { after: 0 } })],
  });
  const rows = [
    new TableRow({ tableHeader: true, cantSplit: true, children: tok.header.map((c, i) => mk(c, i, true)) }),
    ...tok.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => mk(c, i, false)) })),
  ];
  return [new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows }), new Paragraph({ children: [], spacing: { after: 80 } })];
}

function block(tok, dir, shift = 0) {
  switch (tok.type) {
    case 'heading': {
      const lvl = Math.min(5, tok.depth - 1 + shift);
      return [new Paragraph({ heading: HEADS[lvl], children: inline(tok.tokens, {}, dir), spacing: { before: lvl === 0 ? 360 : 220, after: 100 }, keepNext: true })];
    }
    case 'paragraph': {
      const out = [];
      const runs = inline(tok.tokens, { size: 21 }, dir);
      if (runs.length) out.push(new Paragraph({ children: runs, spacing: { after: 100 } }));
      out.push(...imageParagraphs(tok.tokens, dir));
      return out;
    }
    case 'list': return listBlock(tok, dir);
    case 'table': return tableBlock(tok, dir);
    case 'code': {
      const lines = tok.text.split('\n').slice(0, 400);
      return [new Paragraph({
        shading: { type: ShadingType.CLEAR, fill: 'F3F3F3', color: 'auto' }, spacing: { after: 100 },
        children: lines.map((l, i) => new TextRun({ text: l, font: 'Consolas', size: 16, break: i ? 1 : 0 })),
      })];
    }
    case 'blockquote': {
      const out = [];
      for (const k of tok.tokens) out.push(...block(k, dir, shift).map((p) => p));
      return out;
    }
    case 'hr': return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999', space: 1 } }, spacing: { after: 100 } })];
    case 'html': { const x = decode(stripTags(tok.text)).trim(); return x ? [new Paragraph({ children: [new TextRun({ text: x, font: FONT, size: 21 })] })] : []; }
    case 'space': return [];
    default: return tok.raw ? [new Paragraph({ children: [new TextRun({ text: tok.raw, font: FONT, size: 21 })] })] : [];
  }
}

// ---- assemble
const children = [];
children.push(new Paragraph({ spacing: { before: 2400, after: 200 }, children: [new TextRun({ text: title, font: FONT, size: 56, bold: true })] }));
children.push(new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: subtitle, font: FONT, size: 28, color: '555555' })] }));
children.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'Audit date: 8 December 2026. Branch: audit/cleanup. Source of truth: the code in the repository. Not verified: anything that depends on the live Supabase project, Vercel settings, Meta, Resend or Slack.', font: FONT, size: 22 })] }));
children.push(new Paragraph({ children: [new PageBreak()] }));

for (const part of spec) {
  const text = part.file ? fs.readFileSync(part.file, 'utf8') : '';
  const dir = part.file ? path.dirname(path.resolve(part.file)) : '.';
  const shift = part.shift || 0;
  if (part.pageBreak !== false) children.push(new Paragraph({ children: [new PageBreak()] }));
  if (part.heading) children.push(new Paragraph({ heading: HEADS[Math.min(5, part.headingLevel ?? 0)], children: [new TextRun({ text: part.heading, font: FONT })], spacing: { before: 240, after: 120 }, keepNext: true }));
  if (part.banner) children.push(new Paragraph({ shading: { type: ShadingType.CLEAR, fill: 'FBE9D0', color: 'auto' }, spacing: { after: 120 }, children: [new TextRun({ text: part.banner, font: FONT, size: 21, bold: true, color: '8A4B00' })] }));
  const toks = marked.lexer(text, { gfm: true });
  for (const t of toks) children.push(...block(t, dir, shift));
}

const doc = new Document({
  creator: 'BCN audit', title,
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 36, bold: true, font: FONT, color: '222222' }, paragraph: { spacing: { before: 360, after: 120 }, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 30, bold: true, font: FONT, color: '222222' }, paragraph: { spacing: { before: 280, after: 100 }, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 25, bold: true, font: FONT, color: '333333' }, paragraph: { spacing: { before: 220, after: 80 }, outlineLevel: 2 } },
      { id: 'Heading4', name: 'Heading 4', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 22, bold: true, font: FONT, color: '444444' }, paragraph: { spacing: { before: 160, after: 60 }, outlineLevel: 3 } },
      { id: 'Heading5', name: 'Heading 5', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 21, bold: true, font: FONT, color: '444444' }, paragraph: { spacing: { before: 120, after: 40 }, outlineLevel: 4 } },
      { id: 'Heading6', name: 'Heading 6', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 21, italics: true, font: FONT, color: '444444' }, paragraph: { spacing: { before: 100, after: 40 }, outlineLevel: 5 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [0, 1, 2].map((l) => ({ level: l, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540 + l * 360, hanging: 270 } } } })) },
    ...numberingConfigs,
  ] },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: PAGE_H, orientation: PageOrientation.LANDSCAPE }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: title + '   Page ', font: FONT, size: 16, color: '777777' }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: '777777' })] })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(outFile, buf); console.log('wrote', outFile, buf.length); });
