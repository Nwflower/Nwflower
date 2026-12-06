// Shared pieces for render.mjs: text set as glyph outlines, the colour themes, a small
// topographic-map generator (height field → contour lines and streams), and icons.
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const FONTS = JSON.parse(readFileSync(new URL('data/glyphs.json', root), 'utf8'));

// ---------------------------------------------------------------- colour themes
// Every drawing uses these classes, so a theme is only a <style> block.
const PALETTE = {
  light: {
    ink: '#1f2328', mute: '#59636e', faint: '#8b949e', hair: '#d8dee4',
    acc: '#0b7d83', accSoft: '#b9dcdc', topo: '#d3dfdd', topoIdx: '#a9c3c0',
    river: '#3b82c4', paper: '#ffffff', gold: '#c07a06',
  },
  dark: {
    ink: '#e6edf3', mute: '#9da7b3', faint: '#6e7681', hair: '#2a3038',
    acc: '#4cc9bf', accSoft: '#1d4744', topo: '#1f3433', topoIdx: '#2f5250',
    river: '#6cb1f0', paper: '#0d1117', gold: '#e3b341',
  },
};

function rules(c) {
  return [
    `svg{--acc:${c.acc};--topo:${c.topo};--topoIdx:${c.topoIdx};--river:${c.river}}`,
    `.i{fill:${c.ink}}.m{fill:${c.mute}}.f{fill:${c.faint}}.a{fill:${c.acc}}.p{fill:${c.paper}}`,
    `.sh{stroke:${c.hair}}.si{stroke:${c.ink}}.sm{stroke:${c.mute}}.sf{stroke:${c.faint}}.sa{stroke:${c.acc}}`,
    `.ss{stroke:${c.accSoft}}.st{stroke:${c.topo}}.sx{stroke:${c.topoIdx}}.sr{stroke:${c.river}}`,
    `.ga{stop-color:${c.acc}}.y{fill:${c.gold}}.sy{stroke:${c.gold}}`,
  ].join('');
}

const MOTION = [
  '@keyframes flow{to{stroke-dashoffset:-48}}.flow{animation:flow 3.2s linear infinite}',
  '@keyframes ping{0%{transform:scale(.15);opacity:.9}70%,100%{transform:scale(1);opacity:0}}',
  '.ping{transform-box:fill-box;transform-origin:center;animation:ping 3.6s ease-out infinite}',
  '@keyframes rise{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
  '.in{animation:rise .8s cubic-bezier(.2,.7,.2,1) both}',
  // A glint runs down the contours from the summits, level by level, like a wave going out.
  '@keyframes rip{0%,24%,100%{stroke:var(--base)}6%{stroke:var(--acc)}}',
  '.rip{animation:rip 7s ease-in-out infinite}',
  // A survey line sweeping across the sheet.
  '@keyframes scan{0%{transform:translateX(0);opacity:0}8%,86%{opacity:1}100%{transform:translateX(var(--scan));opacity:0}}',
  '.scan{animation:scan 9s cubic-bezier(.45,0,.55,1) infinite}',
  // Lines drawn in once (path needs pathLength="1"), bars grown from the baseline.
  '@keyframes draw{to{stroke-dashoffset:0}}',
  '.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 2.4s cubic-bezier(.4,.1,.2,1) .2s forwards}',
  '@keyframes grow{from{transform:scaleY(0)}to{transform:none}}',
  '.grow{transform-box:fill-box;transform-origin:50% 100%;animation:grow 1.6s cubic-bezier(.2,.7,.2,1) both}',
  '@keyframes drift{to{transform:translateX(var(--period))}}',
  '.drift{animation:drift 7s linear infinite}',
].join('');

export function themeStyle(variant) {
  if (variant === 'auto') {
    return `${rules(PALETTE.light)}@media (prefers-color-scheme:dark){${rules(PALETTE.dark)}}${MOTION}`;
  }
  return rules(PALETTE[variant]) + MOTION;
}

// ---------------------------------------------------------------- text
const r2 = (v) => Math.round(v * 100) / 100;

function glyphOf(font, ch) {
  for (const name of [font, 'sans', 'mono']) {
    const g = FONTS[name]?.glyphs[ch];
    if (g) return { name, g, upm: FONTS[name].upm };
  }
  if (ch !== ' ') throw new Error(`no glyph for ${JSON.stringify(ch)} (run: node scripts/glyphs.mjs)`);
  return null;
}

export function measure(str, font, size, ls = 0) {
  let w = 0;
  for (const ch of str) {
    const hit = glyphOf(font, ch);
    w += (hit ? hit.g[0] / hit.upm : 0.3) * size + ls;
  }
  return str.length ? w - ls : 0;
}

// A document collects the glyphs it uses into <defs>, once each. Ids are per font and character.
const PREFIX = { light: 'l', sans: 's', medium: 'd', mono: 'o' };
export class Doc {
  constructor() { this.defs = new Map(); this.extra = []; }

  glyphId(name, ch) {
    const id = `${PREFIX[name]}${ch.codePointAt(0).toString(36)}`;
    if (!this.defs.has(id)) this.defs.set(id, `<path id="${id}" d="${FONTS[name].glyphs[ch][1]}"/>`);
    return id;
  }

  // anchor: start | middle | end. ls: letter spacing in px.
  // each(i): optional attributes for a group around glyph i, for per-letter animation.
  text(str, { f = 'sans', size = 14, x = 0, y = 0, cls = 'i', anchor = 'start', ls = 0, extra = '', each = null } = {}) {
    str = String(str);
    const width = measure(str, f, size, ls);
    let x0 = x;
    if (anchor === 'middle') x0 -= width / 2;
    if (anchor === 'end') x0 -= width;
    // Runs per font, each in a group scaled from font units.
    const uses = [];
    let pen = 0;
    for (const ch of str) {
      const hit = glyphOf(f, ch);
      if (hit) {
        const s = size / hit.upm;
        const use = `<use href="#${this.glyphId(hit.name, ch)}" transform="translate(${r2(pen)} 0) scale(${r2(s * 1000) / 1000})"/>`;
        uses.push(each ? `<g ${each(uses.length)}>${use}</g>` : use);
        pen += hit.g[0] * s + ls;
      } else {
        pen += 0.3 * size + ls;
      }
    }
    return `<g class="${cls}" transform="translate(${r2(x0)} ${r2(y)})"${extra}>${uses.join('')}</g>`;
  }

  svg({ w, h, label, body, variant = 'light', defs = '', css = '' }) {
    const glyphs = [...this.defs.values()].join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`
      + `<title>${esc(label)}</title><style>${themeStyle(variant)}${css}</style>`
      + `<defs>${glyphs}${defs}</defs>${body}</svg>\n`;
  }
}

// Breaks text into lines no wider than max. Chinese breaks between characters, Latin between
// words; closing punctuation never starts a line. "\n" forces a break.
const NO_START = '，。、；：！？）」》”’·…';
export function wrap(str, font, size, max) {
  const out = [];
  const width = (toks) => measure(toks.join('').trim(), font, size);
  for (const para of String(str).split('\n')) {
    const tokens = para.match(/[A-Za-z0-9+#@./:'’\-_]+\s*|\s+|./gu) ?? [];
    const lines = [[]];
    for (const t of tokens) {
      const line = lines[lines.length - 1];
      if (line.length && width([...line, t]) > max) {
        // Closing punctuation may not start a line: take the token before it along.
        const carry = NO_START.includes(t[0]) && line.length > 1 ? [line.pop()] : [];
        lines.push([...carry, t]);
      } else {
        line.push(t);
      }
    }
    // No line of one or two characters at the end of a paragraph.
    const last = lines[lines.length - 1];
    const prev = lines[lines.length - 2];
    if (prev && last.join('').trim().length <= 2 && prev.length > 3) last.unshift(prev.pop());
    for (const line of lines) if (line.join('').trim()) out.push(line.join('').trim());
  }
  return out;
}

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function fmt(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
}

// ---------------------------------------------------------------- icons (12 × 12, stroked)
export function star(x, y, cls = 'sf', s = 1) {
  const pts = [];
  for (let k = 0; k < 10; k += 1) {
    const r = k % 2 ? 2.6 : 5.6;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${r2(6 + r * Math.cos(a))} ${r2(6.4 + r * Math.sin(a))}`);
  }
  return `<path class="${cls}" transform="translate(${r2(x)} ${r2(y)}) scale(${s})" d="M${pts.join('L')}Z" fill="none" stroke-width="1.1" stroke-linejoin="round"/>`;
}

// A filled star in the star colour, sized to sit beside text of the given size.
export function starFill(x, baseline, size) {
  const s = size / 13;
  const pts = [];
  for (let k = 0; k < 10; k += 1) {
    const r = k % 2 ? 2.7 : 6.2;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${r2(6.2 + r * Math.cos(a))} ${r2(6.6 + r * Math.sin(a))}`);
  }
  return `<path class="y" stroke-linejoin="round" transform="translate(${r2(x)} ${r2(baseline - 11 * s)}) scale(${r2(s * 100) / 100})" d="M${pts.join('L')}Z"/>`;
}

export function fork(x, y, cls = 'sf', s = 1) {
  return `<g class="${cls}" transform="translate(${r2(x)} ${r2(y)}) scale(${s})" fill="none" stroke-width="1.1" stroke-linecap="round">`
    + '<circle cx="3" cy="2.2" r="1.6"/><circle cx="9" cy="2.2" r="1.6"/><circle cx="6" cy="10.2" r="1.6"/>'
    + '<path d="M3 3.8v1.4q0 1.6 1.6 1.6h2.8q1.6 0 1.6-1.6V3.8M6 6.8v1.8"/></g>';
}

export function tri(x, y, cls = 'a', s = 4.2) {
  return `<path class="${cls}" d="M${r2(x)} ${r2(y - s)}L${r2(x + s * 0.95)} ${r2(y + s * 0.6)}H${r2(x - s * 0.95)}Z"/>`;
}

// ---------------------------------------------------------------- terrain
// Deterministic pseudo-random numbers, so the same data always draws the same map.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// peaks: [{ x, y, h, r }] in pixels; r is the spread.
export function terrain({ w, h, peaks, seed = 7 }) {
  const rand = rng(seed);
  const waves = Array.from({ length: 5 }, () => ({
    fx: (0.6 + rand() * 1.8) / w * Math.PI * 2,
    fy: (0.6 + rand() * 1.8) / h * Math.PI * 2,
    p: rand() * Math.PI * 2,
    q: rand() * Math.PI * 2,
    a: 0.025 + rand() * 0.03,
  }));
  const shaped = peaks.map((p) => ({ ...p, rot: rand() * Math.PI, ax: 0.75 + rand() * 0.6 }));
  return (x, y) => {
    let v = 0;
    for (const p of shaped) {
      const dx = x - p.x;
      const dy = y - p.y;
      const u = (dx * Math.cos(p.rot) + dy * Math.sin(p.rot)) / (p.r * p.ax);
      const t = (-dx * Math.sin(p.rot) + dy * Math.cos(p.rot)) / (p.r / p.ax);
      v += p.h * Math.exp(-(u * u + t * t) / 2);
    }
    for (const s of waves) v += s.a * Math.sin(x * s.fx + s.p) * Math.cos(y * s.fy + s.q);
    return v;
  };
}

// Marching squares: one { level, d } per contour level, joined into polylines and smoothed.
export function contours(field, { x0 = 0, y0 = 0, w, h, cell = 4, levels }) {
  const nx = Math.ceil(w / cell);
  const ny = Math.ceil(h / cell);
  const v = [];
  for (let j = 0; j <= ny; j += 1) {
    v.push([]);
    for (let i = 0; i <= nx; i += 1) v[j].push(field(x0 + i * cell, y0 + j * cell));
  }
  return levels.map((level) => {
    // Edge ids: h:i:j between (i,j)-(i+1,j); v:i:j between (i,j)-(i,j+1).
    const pt = (id) => {
      const [kind, si, sj] = id.split(':');
      const i = +si; const j = +sj;
      const a = v[j][i];
      const b = kind === 'h' ? v[j][i + 1] : v[j + 1][i];
      const t = (level - a) / (b - a);
      return kind === 'h' ? [x0 + (i + t) * cell, y0 + j * cell] : [x0 + i * cell, y0 + (j + t) * cell];
    };
    const links = new Map();
    const link = (a, b) => {
      if (!links.has(a)) links.set(a, []);
      if (!links.has(b)) links.set(b, []);
      links.get(a).push(b);
      links.get(b).push(a);
    };
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const tl = v[j][i] > level; const tr = v[j][i + 1] > level;
        const br = v[j + 1][i + 1] > level; const bl = v[j + 1][i] > level;
        const code = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
        const T = `h:${i}:${j}`; const B = `h:${i}:${j + 1}`; const L = `v:${i}:${j}`; const R = `v:${i + 1}:${j}`;
        const centre = (v[j][i] + v[j][i + 1] + v[j + 1][i] + v[j + 1][i + 1]) / 4 > level;
        switch (code) {
          case 1: case 14: link(L, B); break;
          case 2: case 13: link(B, R); break;
          case 3: case 12: link(L, R); break;
          case 4: case 11: link(T, R); break;
          case 6: case 9: link(T, B); break;
          case 7: case 8: link(L, T); break;
          case 5: if (centre) { link(L, T); link(B, R); } else { link(L, B); link(T, R); } break;
          case 10: if (centre) { link(L, B); link(T, R); } else { link(L, T); link(B, R); } break;
          default: break;
        }
      }
    }
    // Walk the links into polylines, open ones first so they are not cut in the middle.
    const seen = new Set();
    const lines = [];
    const walk = (start) => {
      const line = [start];
      seen.add(start);
      let cur = start;
      for (;;) {
        const next = links.get(cur).find((n) => !seen.has(n));
        if (!next) break;
        seen.add(next);
        line.push(next);
        cur = next;
      }
      const closed = line.length > 2 && links.get(cur).includes(start);
      lines.push({ pts: line.map(pt), closed });
    };
    for (const [id, ns] of links) if (ns.length === 1 && !seen.has(id)) walk(id);
    for (const id of links.keys()) if (!seen.has(id)) walk(id);
    const d = lines.filter((l) => l.pts.length > 3).map((l) => smooth(simplify(l.pts, 0.35), l.closed)).join('');
    return { level, d };
  });
}

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let worst = 0; let at = 0;
  for (let k = 1; k < pts.length - 1; k += 1) {
    const p = pts[k];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dist = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (dist > worst) { worst = dist; at = k; }
  }
  if (worst <= eps) return [a, b];
  return [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

// Quadratic curves through the midpoints: smooth, and cheap to write.
export function smooth(pts, closed = false) {
  const f = (p) => `${r2(p[0] * 10) / 10} ${r2(p[1] * 10) / 10}`;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (pts.length < 3) return `M${f(pts[0])}L${f(pts[pts.length - 1])}`;
  if (closed) {
    let d = `M${f(mid(pts[pts.length - 1], pts[0]))}`;
    for (let k = 0; k < pts.length; k += 1) d += `Q${f(pts[k])} ${f(mid(pts[k], pts[(k + 1) % pts.length]))}`;
    return `${d}Z`;
  }
  let d = `M${f(pts[0])}`;
  for (let k = 1; k < pts.length - 1; k += 1) d += `Q${f(pts[k])} ${f(mid(pts[k], pts[k + 1]))}`;
  return `${d}L${f(pts[pts.length - 1])}`;
}

// A stream: follows the steepest way down from a start point until it leaves the box.
export function stream(field, [sx, sy], { x0, y0, w, h, step = 2.2, max = 600 }) {
  const pts = [[sx, sy]];
  let [x, y] = [sx, sy];
  let [px, py] = [0, 0];
  for (let k = 0; k < max; k += 1) {
    const e = 1.5;
    let gx = (field(x + e, y) - field(x - e, y)) / (2 * e);
    let gy = (field(x, y + e) - field(x, y - e)) / (2 * e);
    const g = Math.hypot(gx, gy);
    if (g < 1e-6) break;
    // A little inertia keeps it from zig-zagging along flat valley floors.
    gx = -gx / g * 0.7 + px * 0.3; gy = -gy / g * 0.7 + py * 0.3;
    const n = Math.hypot(gx, gy) || 1;
    [px, py] = [gx / n, gy / n];
    x += px * step; y += py * step;
    pts.push([x, y]);
    if (x < x0 || x > x0 + w || y < y0 || y > y0 + h) break;
  }
  return smooth(simplify(pts, 0.6));
}
