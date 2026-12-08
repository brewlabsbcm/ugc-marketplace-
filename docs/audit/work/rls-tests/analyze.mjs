import { ALLOW_WRITE, ALLOW_READ } from './templates.mjs';
import { ACTORS } from './lib.mjs';
import fs from 'fs';
const m = JSON.parse(fs.readFileSync('matrix.json','utf8'));
export const findings = [];
const fmtC = (c) => c.err ? c.err : `${c.a??0}/${c.b??0}/${c.g??0}${c.p?'/p'+c.p:''}`;
const OPEN_B = 3; // open+approved briefs of family B (b1,b3,b4)
function selVerdict(T, ak, c) {
  if (!c || c.err) return 'ok';
  const a = ACTORS[ak]; const rule = ALLOW_READ[T]; const k = a.kind;
  const total = c.a + c.b + c.g + (c.p||0);
  if (k === 'service') return 'ok';
  if (k === 'admin') return rule === 'none' || rule === 'creator' || rule==='creator,brand' || rule==='brand' ? (total>0 && ['none'].includes(rule) ? 'NOTE' : 'ok') : 'ok';
  const fam = a.fam; const other = fam === 'A' ? c.b : c.a;
  const own = fam === 'A' ? c.a : fam==='B' ? c.b : (c.p||0);
  if (rule === 'global') return 'ok';
  if (rule === 'market') { if (k==='creator' && fam && other > OPEN_B) return 'FAIL-cross'; if (k==='brand' && total>0) return 'FAIL-role'; if (!fam) return total>0?'FAIL-anon':'ok'; return 'ok'; }
  const allowed = rule.split(',').includes(k);
  if (!fam) return (c.a+c.b+(c.p||0)) > 0 ? 'FAIL-anon/stranger' : 'ok';
  // creator/brand actor
  if (rule === 'creator,brand' && T === 'briefs' && k==='creator') return other > OPEN_B ? 'FAIL-cross' : 'ok';
  if (other > 0) return 'FAIL-cross';
  if (!allowed && (own > 0 || c.g > 0)) return 'FAIL-role';
  return 'ok';
}
export function verdicts() {
  const out = [];
  for (const T of m.tables) for (const ak of Object.keys(ACTORS)) {
    const full = m.cells[`${T}|${ak}|full`]; const rls = m.cells[`${T}|${ak}|rls`];
    const a = ACTORS[ak]; const k = a.kind;
    out.push({ T, ak, kind: 'select', v: selVerdict(T, ak, full.select), cell: full.select });
    for (const op of ['insert','update','delete']) {
      for (const [mode, cc] of [['full', full], ['rls', rls]]) {
        const c = cc[op]; if (!c) continue;
        const allowStr = k==='service' ? 'IUD' : (ALLOW_WRITE[k]?.[T] ?? '');
        const letter = op[0].toUpperCase();
        const okOwnAllowed = allowStr.includes(letter);
        let res = [];
        if (op === 'insert') {
          for (const [w, r] of Object.entries(c)) {
            if (r.ok) { if (k==='service') continue; if (w==='cross') res.push('FAIL-cross-write'); else if (!okOwnAllowed || !a.fam && k!=='admin') res.push('FAIL-unexpected-write'); }
          }
        } else {
          const n = c.n ?? ((c.a||0)+(c.b||0)+(c.g||0)+(c.p||0));
          if (!c.err && n>0 && k!=='service') {
            const other = a.fam==='A'?c.b : a.fam==='B'?c.a : 0;
            if (other>0) res.push('FAIL-cross-write');
            else if (!okOwnAllowed) res.push('FAIL-unexpected-write');
          }
        }
        out.push({ T, ak, kind: op, mode, v: res.join(',') || 'ok', cell: c });
      }
    }
  }
  return out;
}
if (process.argv[1].endsWith('analyze.mjs')) {
  const v = verdicts();
  const bad = v.filter(x => x.v && x.v !== 'ok');
  for (const x of bad) console.log(x.mode||'full', x.kind, x.T, x.ak, x.v, JSON.stringify(x.cell).slice(0,200));
  console.log(bad.length, 'flagged');
}
