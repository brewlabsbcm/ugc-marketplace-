const fs = require('fs');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles', 'tokens.css'), 'utf8').replace(/\r\n/g, '\n');
function block(start) {
  const i = css.indexOf(start);
  const j = css.indexOf('\n}', i);
  return css.slice(i, j);
}
const vars = (b) => Object.fromEntries([...b.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\b/g)].map((m) => [m[1], m[2]]));
const light = vars(block('[data-panel] {\n  color-scheme: light;'));
const darkBlock = block("[data-theme='dark'] [data-panel] {");
const dark = { ...light, ...vars(darkBlock) };
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const L = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['ink on canvas', 'ink', 'canvas', 4.5], ['ink-2 on canvas', 'ink-2', 'canvas', 4.5], ['ink-3 on canvas', 'ink-3', 'canvas', 4.5],
  ['ink-3 on surface-2', 'ink-3', 'surface-2', 4.5], ['on-accent on accent', 'on-accent', 'accent', 4.5], ['accent-text on canvas', 'accent-text', 'canvas', 4.5],
  ['accent-text on accent-wash', 'accent-text', 'accent-wash', 4.5], ['ok on ok-wash', 'ok', 'ok-wash', 4.5], ['warn on warn-wash', 'warn', 'warn-wash', 4.5],
  ['danger on danger-wash', 'danger', 'danger-wash', 4.5], ['info on info-wash', 'info', 'info-wash', 4.5], ['lock on lock-wash', 'lock', 'lock-wash', 4.5],
  ['confirm on confirm-wash', 'confirm', 'confirm-wash', 4.5], ['on-solid on ok', 'on-solid', 'ok', 4.5], ['on-solid on danger', 'on-solid', 'danger', 4.5],
  ['tip-ink on tip-bg', 'tip-ink', 'tip-bg', 4.5], ['focus on canvas (3:1)', 'focus', 'canvas', 3],
];
let bad = 0;
for (const [name, theme] of [['light', light], ['dark', dark]]) {
  for (const [label, fg, bg, min] of pairs) {
    if (!theme[fg] || !theme[bg]) { console.log(name, label, 'MISSING', fg, bg); continue; }
    const r = ratio(theme[fg], theme[bg]);
    if (r < min) { bad++; console.log(name, 'FAIL', label, r.toFixed(2), theme[fg], theme[bg]); }
  }
}
console.log(bad ? bad + ' pairs below AA' : 'all listed pairs pass AA');
