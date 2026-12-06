// Renders assets/*.svg and README.md from data/config.json and data/stats.json.
// Usage: node scripts/render.mjs          README points at ./assets (for previewing)
//        node scripts/render.mjs --pin    README points at the images as of HEAD, so
//                                         GitHub's image cache never serves an older copy
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import {
  Doc, wrap, measure, fmt, esc, star, fork, tri, terrain, contours, stream, smooth,
} from './lib.mjs';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const stats = JSON.parse(await readFile(new URL('data/stats.json', root), 'utf8'));
const pin = process.argv.includes('--pin');
const W = 900; // wide images
const N = 420; // narrow images, shown below 600 px
const today = stats.fetchedAt.slice(0, 10);
const repo = (full) => stats.repoStats[full] ?? { stars: 0, forks: 0, language: null, release: null };
const short = (full) => full.split('/')[1];

const files = new Map(); // name → svg
// Draw once per variant: light and dark at full width, and a narrow one that follows the
// reader's colour scheme by itself.
function emit(name, draw, { narrow = true } = {}) {
  for (const variant of ['light', 'dark']) files.set(`${name}-${variant}.svg`, draw({ variant, wide: true }));
  if (narrow) files.set(`${name}-narrow.svg`, draw({ variant: 'auto', wide: false }));
}

// ---------------------------------------------------------------- hero: a map of the work
function mapLayer(doc, { x0, y0, w, h, fadeFrom }) {
  const maxStars = Math.max(...config.peaks.map((p) => repo(p.repo).stars), 1);
  const peaks = config.peaks.map((p) => {
    const t = Math.log10(repo(p.repo).stars + 1) / Math.log10(maxStars + 1);
    const size = Math.min(w, h * 1.9);
    return { ...p, x: x0 + p.x * w, y: y0 + p.y * h, h: 0.35 + 0.65 * t, r: size * (0.045 + 0.075 * t) };
  });
  const field = terrain({ w, h, peaks, seed: 11 });
  // Contour levels spread evenly up to just under the highest ground.
  let top = 0;
  for (let y = y0; y <= y0 + h; y += 4) for (let x = x0; x <= x0 + w; x += 4) top = Math.max(top, field(x, y));
  const levels = Array.from({ length: 17 }, (_, k) => 0.06 + (k * (top * 0.97 - 0.06)) / 16);
  const lines = contours(field, { x0, y0, w, h, cell: 3, levels });

  // Climb a little from each configured spot to its summit, to put the marker on top.
  const summit = (p) => {
    let [x, y] = [p.x, p.y];
    for (let k = 0; k < 20; k += 1) {
      const gx = field(x + 1, y) - field(x - 1, y);
      const gy = field(x, y + 1) - field(x, y - 1);
      const g = Math.hypot(gx, gy);
      if (g < 1e-5) break;
      x += (gx / g) * 0.8; y += (gy / g) * 0.8;
    }
    return [x, y];
  };

  const box = { x0, y0, w, h };
  const main = summit(peaks[0]);
  const rivers = [[13, 12], [-14, 9]].map(([dx, dy]) => stream(field, [main[0] + dx, main[1] + dy], box));
  const second = summit(peaks[1]);
  rivers.push(stream(field, [second[0] + 10, second[1] + 10], box));

  const mask = fadeFrom ? `<linearGradient id="fade" ${fadeFrom}><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`
    + `<mask id="m" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${w}" height="${h}"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#fade)"/></mask>` : '';
  const clip = `<clipPath id="c"><rect x="${x0}" y="${y0}" width="${w}" height="${h}"/></clipPath>`;

  let out = `<g clip-path="url(#c)"${fadeFrom ? ' mask="url(#m)"' : ''} fill="none" stroke-linecap="round">`;
  lines.forEach((l, k) => {
    if (!l.d) return;
    const index = k % 5 === 4;
    out += `<path class="${index ? 'sx' : 'st'}" stroke-width="${index ? 1.1 : 0.75}" d="${l.d}"/>`;
  });
  for (const d of rivers) {
    out += `<path class="sr" stroke-width="1.2" opacity=".45" d="${d}"/>`;
    out += `<path class="sr flow" stroke-width="1.3" stroke-dasharray="4 8" d="${d}"/>`;
  }
  out += '</g>';

  // Summit markers: the elevation of each peak is its star count.
  // Labels try the right of the marker, then the left, then a line lower, avoiding each other.
  const taken = [];
  const overlaps = (b) => taken.some((t) => b.x < t.x + t.w && t.x < b.x + b.w && b.y < t.y + t.h && t.y < b.y + b.h);
  peaks.forEach((p, k) => {
    const [sx, sy] = summit(p);
    const name = short(p.repo).toUpperCase();
    const label = `${name}  ${fmt(repo(p.repo).stars)}`;
    const lw = measure(label, 'mono', 9, 0.6);
    const tries = [[sx + 9, sy], [sx - 9 - lw, sy], [sx - lw / 2, sy + 17], [sx - lw / 2, sy - 12]];
    const fits = ([lx, ly]) => lx > x0 + 4 && lx + lw < x0 + w - 4 && ly - 10 > y0 && ly + 4 < y0 + h;
    const [lx, ly] = tries.find((t) => fits(t) && !overlaps({ x: t[0] - 2, y: t[1] - 10, w: lw + 4, h: 14 })) ?? tries[0];
    taken.push({ x: lx - 2, y: ly - 10, w: lw + 4, h: 14 }, { x: sx - 6, y: sy - 6, w: 12, h: 12 });
    if (k === 0) out += `<circle class="ping sa" cx="${sx}" cy="${sy}" r="13" fill="none" stroke-width="1"/>`;
    out += `<circle class="p" cx="${sx}" cy="${sy - 0.5}" r="6.5" opacity=".85"/>`;
    out += tri(sx, sy, k === 0 ? 'a' : 'm', k === 0 ? 4.6 : 3.6);
    out += `<rect class="p" x="${lx - 2}" y="${ly - 10}" width="${lw + 4}" height="13" opacity=".8"/>`;
    out += doc.text(name, { f: 'mono', size: 9, x: lx, y: ly, cls: k === 0 ? 'i' : 'm', ls: 0.6 });
    out += doc.text(fmt(repo(p.repo).stars), { f: 'mono', size: 9, x: lx + lw, y: ly, cls: 'a', anchor: 'end', ls: 0.6 });
  });

  // Sheet furniture: corner marks, edge ticks, north arrow.
  let frame = '<g fill="none" stroke-width="1" class="sf" opacity=".7">';
  const c = 9;
  frame += `<path d="M${x0} ${y0 + c}V${y0}H${x0 + c}M${x0 + w - c} ${y0}H${x0 + w}V${y0 + c}M${x0 + w} ${y0 + h - c}V${y0 + h}H${x0 + w - c}M${x0 + c} ${y0 + h}H${x0}V${y0 + h - c}"/>`;
  for (let x = x0 + 40; x < x0 + w - 20; x += 40) frame += `<path d="M${x} ${y0}v3M${x} ${y0 + h}v-3"/>`;
  for (let y = y0 + 40; y < y0 + h - 20; y += 40) frame += `<path d="M${x0 + w} ${y}h-3"/>`;
  const nx = x0 + w - 18; const ny = y0 + 18;
  frame += `<path d="M${nx} ${ny + 13}V${ny}m-3 4 3-4 3 4"/></g>`;
  frame += doc.text('N', { f: 'mono', size: 8.5, x: nx, y: ny + 23, cls: 'f', anchor: 'middle' });
  const sw = measure(config.sheet, 'mono', 8, 1);
  frame += `<rect class="p" x="${x0 + w - sw - 10}" y="${y0 + h - 17}" width="${sw + 6}" height="12" opacity=".85"/>`;
  frame += doc.text(config.sheet, { f: 'mono', size: 8, x: x0 + w - 7, y: y0 + h - 8, cls: 'f', anchor: 'end', ls: 1 });
  return { body: out + frame, defs: mask + clip };
}

function statRow(doc, { x, y, max }) {
  const items = [
    [fmt(stats.stars), config.stats.stars],
    [String(stats.repos), config.stats.repos],
    [fmt(stats.contributions), config.stats.contributions],
  ];
  let out = '';
  let cx = x; let cy = y;
  for (const [num, label] of items) {
    const nw = measure(num, 'mono', 15, 0);
    const lw = measure(label, 'mono', 8.5, 1);
    if (cx > x && cx + nw + 6 + lw > x + max) { cx = x; cy += 24; }
    out += doc.text(num, { f: 'mono', size: 15, x: cx, y: cy, cls: 'i' });
    out += doc.text(label, { f: 'mono', size: 8.5, x: cx + nw + 6, y: cy - 0.5, cls: 'f', ls: 1 });
    cx += nw + 6 + lw + 24;
  }
  return { out, bottom: cy };
}

emit('hero', ({ variant, wide }) => {
  const doc = new Doc();
  if (wide) {
    const map = mapLayer(doc, { x0: 450, y0: 10, w: 450, h: 230, fadeFrom: 'x1="450" x2="560" y1="0" y2="0" gradientUnits="userSpaceOnUse"' });
    let body = map.body + '<g class="in">';
    body += doc.text(config.coords, { f: 'mono', size: 10, x: 0, y: 26, cls: 'f', ls: 1.6 });
    body += doc.text(config.name, { f: 'light', size: 50, x: -2, y: 88, cls: 'i', ls: 5 });
    const nameW = measure(config.name, 'light', 50, 5);
    body += doc.text(config.user, { f: 'mono', size: 13, x: nameW + 14, y: 86, cls: 'a' });
    const zh = wrap(config.taglineZh, 'sans', 16, 430);
    zh.forEach((line, k) => { body += doc.text(line, { size: 16, x: 0, y: 128 + k * 26, cls: 'm' }); });
    let y = 128 + zh.length * 26 - 2;
    const en = wrap(config.taglineEn, 'mono', 10.5, 420);
    en.forEach((line, k) => { body += doc.text(line, { f: 'mono', size: 10.5, x: 0, y: y + k * 15, cls: 'f' }); });
    y += en.length * 15 + 26;
    body += statRow(doc, { x: 0, y, max: 440 }).out;
    body += '</g>';
    return doc.svg({ w: W, h: 250, label: `${config.name} · ${config.user}`, body, variant, defs: map.defs });
  }
  const map = mapLayer(doc, { x0: 0, y0: 4, w: N, h: 176, fadeFrom: 'x1="0" x2="0" y1="150" y2="180" gradientUnits="userSpaceOnUse" spreadMethod="pad"' });
  // Narrow: fade towards the bottom instead, so the text below reads cleanly.
  const defs = map.defs.replace('<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/>', '<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>');
  let body = map.body + '<g class="in">';
  body += doc.text(config.coords, { f: 'mono', size: 9.5, x: 0, y: 208, cls: 'f', ls: 1.4 });
  body += doc.text(config.name, { f: 'light', size: 42, x: -2, y: 258, cls: 'i', ls: 4 });
  const nameW = measure(config.name, 'light', 42, 4);
  body += doc.text(config.user, { f: 'mono', size: 12, x: nameW + 12, y: 256, cls: 'a' });
  let y = 294;
  const zh = wrap(config.taglineZh, 'sans', 15, N - 6);
  zh.forEach((line, k) => { body += doc.text(line, { size: 15, x: 0, y: y + k * 24, cls: 'm' }); });
  y += zh.length * 24 - 2;
  const en = wrap(config.taglineEn, 'mono', 10, N - 10);
  en.forEach((line, k) => { body += doc.text(line, { f: 'mono', size: 10, x: 0, y: y + k * 14, cls: 'f' }); });
  y += en.length * 14 + 26;
  const row = statRow(doc, { x: 0, y, max: N });
  body += `${row.out}</g>`;
  return doc.svg({ w: N, h: row.bottom + 12, label: `${config.name} · ${config.user}`, body, variant, defs });
});

// ---------------------------------------------------------------- section labels
function label(section, right = '') {
  emit(`label-${section.id}`, ({ variant, wide }) => {
    const doc = new Doc();
    const w = wide ? W : N;
    const y = 30;
    let body = doc.text(section.no, { f: 'mono', size: 11, x: 0, y, cls: 'a', ls: 1 });
    body += doc.text(section.zh, { f: 'medium', size: 16, x: 30, y: y + 0.5, cls: 'i' });
    let x = 30 + measure(section.zh, 'medium', 16) + 12;
    if (wide || x + measure(section.en, 'mono', 9, 1.4) < w - 40) {
      body += doc.text(section.en, { f: 'mono', size: 9, x, y: y - 0.5, cls: 'f', ls: 1.4 });
      x += measure(section.en, 'mono', 9, 1.4) + 14;
    }
    let end = w;
    if (right && wide) {
      body += doc.text(right, { f: 'mono', size: 9, x: w, y: y - 0.5, cls: 'f', anchor: 'end', ls: 1 });
      end = w - measure(right, 'mono', 9, 1) - 12;
    }
    body += `<path class="sh" d="M${x} ${y - 4}H${end}" stroke-width="1"/>`;
    body += `<path class="sf" d="M${end} ${y - 7}v6" stroke-width="1"/>`;
    return doc.svg({ w, h: 44, label: `${section.zh} · ${section.en}`, body, variant });
  });
}

// ---------------------------------------------------------------- featured: Reims-Go
// A Windows window holding a macOS window, with the same contour country inside.
function macInWindows(doc, { x, y, s }) {
  const p = (v) => Math.round(v * s * 100) / 100;
  let out = `<g transform="translate(${x} ${y})" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">`;
  // outer: square-cornered window, controls on the right
  out += `<rect class="sm" x="0" y="0" width="${p(280)}" height="${p(164)}" rx="${p(3)}" opacity=".6"/>`;
  out += `<path class="sm" opacity=".6" d="M0 ${p(20)}H${p(280)}M${p(226)} ${p(10)}h${p(8)}M${p(244)} ${p(6.5)}h${p(7)}v${p(7)}h-${p(7)}zM${p(262)} ${p(6.5)}l${p(7)} ${p(7)}m0-${p(7)}l-${p(7)} ${p(7)}"/>`;
  // inner: rounded window, traffic lights on the left
  const ix = p(34); const iy = p(40); const iw = p(212); const ih = p(108);
  out += `<rect class="p" x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="${p(8)}" stroke="none"/>`;
  out += `<clipPath id="inner"><rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="${p(8)}"/></clipPath>`;
  const field = terrain({ w: iw, h: ih, seed: 3, peaks: [{ x: ix + iw * 0.62, y: iy + ih * 0.62, h: 1, r: iw * 0.2 }, { x: ix + iw * 0.25, y: iy + ih * 0.85, h: 0.6, r: iw * 0.15 }] });
  const lines = contours(field, { x0: ix, y0: iy + p(18), w: iw, h: ih - p(18), cell: 2.5, levels: Array.from({ length: 12 }, (_, k) => 0.1 + k * 0.08) });
  out += '<g clip-path="url(#inner)">';
  lines.forEach((l, k) => { if (l.d) out += `<path class="${k % 4 === 3 ? 'sx' : 'st'}" stroke-width="${k % 4 === 3 ? 1 : 0.7}" d="${l.d}"/>`; });
  out += '</g>';
  out += `<rect class="sa" x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="${p(8)}" stroke-width="1.2"/>`;
  out += `<path class="sa" d="M${ix} ${iy + p(18)}H${ix + iw}" opacity=".5"/>`;
  [0, 1, 2].forEach((k) => { out += `<circle class="sa" cx="${ix + p(11 + k * 10)}" cy="${iy + p(9)}" r="${p(2.6)}"/>`; });
  // a cursor, mid-gesture
  const cx = ix + iw * 0.7; const cy = iy + ih * 0.38;
  out += `<path class="p" stroke="none" d="M${cx} ${cy}l0 ${p(13)} ${p(3.5)}-${p(3.4)} ${p(5)} 0z"/>`;
  out += `<path class="si" stroke-width="1.1" d="M${cx} ${cy}l0 ${p(13)} ${p(3.5)}-${p(3.4)} ${p(5)} 0z"/>`;
  out += '</g>';
  return out;
}

function meta(doc, full, { x, y, end = false, size = 11 }) {
  const r = repo(full);
  const parts = [];
  if (r.language) parts.push(r.language);
  if (r.release) parts.push(r.release.tag);
  const tail = parts.join(' · ');
  const starW = 12 + 5 + measure(fmt(r.stars), 'mono', size);
  const forkW = r.forks ? 12 + 5 + measure(fmt(r.forks), 'mono', size) + 14 : 0;
  const tailW = tail ? measure(tail, 'mono', size - 1) + 16 : 0;
  let cx = end ? x - (starW + forkW + tailW) : x;
  let out = star(cx, y - 10, 'sf');
  out += doc.text(fmt(r.stars), { f: 'mono', size, x: cx + 17, y, cls: 'i' });
  cx += starW + 14;
  if (r.forks) {
    out += fork(cx, y - 10.5, 'sf');
    out += doc.text(fmt(r.forks), { f: 'mono', size, x: cx + 17, y, cls: 'm' });
    cx += forkW;
  }
  if (tail) out += doc.text(tail, { f: 'mono', size: size - 1, x: cx + (r.forks ? 2 : 2), y, cls: 'f' });
  return out;
}

function featured(section) {
  const f = section.featured;
  emit(`featured-${short(f.repo).toLowerCase()}`, ({ variant, wide }) => {
    const doc = new Doc();
    const name = short(f.repo);
    if (wide) {
      let body = '<g class="in">';
      body += doc.text(f.kicker, { f: 'mono', size: 10, x: 0, y: 30, cls: 'a', ls: 1.6 });
      body += doc.text(name, { f: 'medium', size: 34, x: -1, y: 74, cls: 'i' });
      const zh = wrap(f.zh, 'sans', 16, 500);
      zh.forEach((line, k) => { body += doc.text(line, { size: 16, x: 0, y: 108 + k * 24, cls: 'm' }); });
      let y = 108 + zh.length * 24 - 2;
      body += doc.text(f.en, { f: 'mono', size: 10.5, x: 0, y, cls: 'f' });
      y += 36;
      body += meta(doc, f.repo, { x: 0, y, size: 12 });
      body += '</g>';
      body += macInWindows(doc, { x: 610, y: 14, s: 1 });
      return doc.svg({ w: W, h: 192, label: `${name}: ${f.zh}`, body, variant });
    }
    let body = macInWindows(doc, { x: 1, y: 4, s: 0.8 });
    let y = 4 + 164 * 0.8 + 34;
    body += doc.text(f.kicker, { f: 'mono', size: 9.5, x: 0, y, cls: 'a', ls: 1.4 });
    y += 40;
    body += doc.text(name, { f: 'medium', size: 30, x: -1, y, cls: 'i' });
    y += 32;
    const zh = wrap(f.zh, 'sans', 15, N - 4);
    zh.forEach((line, k) => { body += doc.text(line, { size: 15, x: 0, y: y + k * 23, cls: 'm' }); });
    y += zh.length * 23 - 3;
    const en = wrap(f.en, 'mono', 10, N - 6);
    en.forEach((line, k) => { body += doc.text(line, { f: 'mono', size: 10, x: 0, y: y + k * 14, cls: 'f' }); });
    y += en.length * 14 + 26;
    body += meta(doc, f.repo, { x: 0, y, size: 11.5 });
    return doc.svg({ w: N, h: y + 12, label: `${name}: ${f.zh}`, body, variant });
  });
}

// ---------------------------------------------------------------- work rows
function work(w, index) {
  emit(`work-${short(w.repo).toLowerCase()}`, ({ variant, wide }) => {
    const doc = new Doc();
    const name = short(w.repo);
    const r = repo(w.repo);
    const no = String(index + 1).padStart(2, '0');
    if (wide) {
      let body = '<g class="in">';
      body += doc.text(no, { f: 'mono', size: 10, x: 0, y: 29, cls: 'f', ls: 0.5 });
      body += doc.text(name, { f: 'medium', size: 18, x: 36, y: 30, cls: 'i' });
      body += doc.text(w.kicker, { f: 'mono', size: 9, x: 36 + measure(name, 'medium', 18) + 12, y: 29, cls: 'a', ls: 1.3 });
      body += doc.text(w.zh, { size: 14, x: 36, y: 56, cls: 'm' });
      body += doc.text(w.en, { f: 'mono', size: 10, x: 36, y: 76, cls: 'f' });
      // right column
      body += star(W - 17 - measure(fmt(r.stars), 'mono', 15), 18, 'sf');
      body += doc.text(fmt(r.stars), { f: 'mono', size: 15, x: W, y: 30, cls: 'i', anchor: 'end' });
      const tail = [r.language, r.release?.tag].filter(Boolean).join(' · ');
      if (tail) body += doc.text(tail, { f: 'mono', size: 9.5, x: W, y: 55, cls: 'f', anchor: 'end' });
      body += '</g>';
      body += `<path class="sh" d="M36 95.5H${W}" stroke-width="1"/>`;
      return doc.svg({ w: W, h: 96, label: `${name}: ${w.zh}`, body, variant });
    }
    let body = doc.text(no, { f: 'mono', size: 9.5, x: 0, y: 27, cls: 'f' });
    body += doc.text(name, { f: 'medium', size: 17, x: 28, y: 28, cls: 'i' });
    body += star(N - 16 - measure(fmt(r.stars), 'mono', 13), 17, 'sf');
    body += doc.text(fmt(r.stars), { f: 'mono', size: 13, x: N, y: 28, cls: 'i', anchor: 'end' });
    body += doc.text(w.kicker, { f: 'mono', size: 8.5, x: 28, y: 47, cls: 'a', ls: 1.2 });
    let y = 72;
    const zh = wrap(w.zh, 'sans', 14, N - 30);
    zh.forEach((line, k) => { body += doc.text(line, { size: 14, x: 28, y: y + k * 22, cls: 'm' }); });
    y += zh.length * 22 - 3;
    const en = wrap(w.en, 'mono', 9.5, N - 32);
    en.forEach((line, k) => { body += doc.text(line, { f: 'mono', size: 9.5, x: 28, y: y + k * 13.5, cls: 'f' }); });
    y += (en.length - 1) * 13.5 + 18;
    body += `<path class="sh" d="M28 ${y + 0.5}H${N}" stroke-width="1"/>`;
    return doc.svg({ w: N, h: y + 1, label: `${name}: ${w.zh}`, body, variant });
  });
}

// ---------------------------------------------------------------- chips
function chip(name, draw) {
  for (const variant of ['light', 'dark']) files.set(`chip-${name}-${variant}.svg`, draw(variant));
}
const H = 28;
function repoChip(full) {
  const slug = short(full).toLowerCase();
  const r = repo(full);
  chip(slug, (variant) => {
    const doc = new Doc();
    const name = short(full);
    const nw = measure(name, 'mono', 11.5);
    const cw = measure(fmt(r.stars), 'mono', 11.5);
    const w = Math.ceil(12 + nw + 10 + 12 + 4 + cw + 12);
    let body = `<rect class="sh" x=".5" y=".5" width="${w - 1}" height="${H - 1}" rx="${(H - 1) / 2}" fill="none" stroke-width="1"/>`;
    body += doc.text(name, { f: 'mono', size: 11.5, x: 12, y: 18, cls: 'm' });
    body += star(12 + nw + 9, 7.6, 'sf', 0.95);
    body += doc.text(fmt(r.stars), { f: 'mono', size: 11.5, x: 12 + nw + 10 + 16, y: 18, cls: 'i' });
    return doc.svg({ w, h: H, label: `${full} ★${r.stars}`, body, variant });
  });
  return slug;
}
function textChip(slug, text, { accent = false } = {}) {
  chip(slug, (variant) => {
    const doc = new Doc();
    if (!accent) {
      const w = Math.ceil(measure(text, 'sans', 12.5) + 4);
      return doc.svg({ w, h: H, label: text, body: doc.text(text, { size: 12.5, x: 0, y: 18.5, cls: 'f' }), variant });
    }
    const w = Math.ceil(measure(text, 'mono', 11.5) + 24);
    let body = `<rect class="ss" x=".5" y=".5" width="${w - 1}" height="${H - 1}" rx="${(H - 1) / 2}" fill="none" stroke-width="1"/>`;
    body += doc.text(text, { f: 'mono', size: 11.5, x: 12, y: 18, cls: 'a' });
    return doc.svg({ w, h: H, label: text, body, variant });
  });
  return slug;
}

// ---------------------------------------------------------------- the year, as a terrain profile
function year(section) {
  const days = stats.days;
  const n = days.length;
  const counts = days.map((d) => d[1]);
  const avg = counts.map((_, k) => {
    let s = 0; let c = 0;
    for (let j = k - 3; j <= k + 3; j += 1) if (j >= 0 && j < n) { s += counts[j]; c += 1; }
    return s / c;
  });
  const top = Math.max(...avg, 1);
  const peakAt = avg.indexOf(Math.max(...avg));
  const peakWeek = counts.slice(Math.max(0, peakAt - 3), peakAt + 4).reduce((a, b) => a + b, 0);
  let streak = 0; let run = 0;
  for (const c of counts) { run = c > 0 ? run + 1 : 0; streak = Math.max(streak, run); }
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  emit(`year`, ({ variant, wide }) => {
    const doc = new Doc();
    const w = wide ? W : N;
    const base = wide ? 156 : 170;
    const height = wide ? 82 : 76;
    const X = (k) => (k / (n - 1)) * (w - 2) + 1;
    const Y = (v) => base - (Math.sqrt(v / top)) * height;
    let body = '<g class="in">';
    const total = fmt(stats.contributions);
    body += doc.text(total, { f: 'light', size: wide ? 36 : 32, x: -1, y: 42, cls: 'i' });
    body += doc.text(section.total, { size: 13, x: measure(total, 'light', wide ? 36 : 32) + 8, y: 41, cls: 'm' });
    const streakText = section.streak.replace('{n}', streak);
    const range = `${days[0][0]} → ${days[n - 1][0]}`;
    if (wide) {
      body += doc.text(streakText, { size: 12.5, x: w, y: 28, cls: 'm', anchor: 'end' });
      body += doc.text(range, { f: 'mono', size: 9, x: w, y: 45, cls: 'f', anchor: 'end', ls: 0.4 });
    } else {
      body += doc.text(`${streakText}  ·  ${range}`, { f: 'mono', size: 9, x: 0, y: 66, cls: 'f' });
    }
    body += '</g>';
    // hachures, every other day, then the ridge line
    let hatch = '';
    for (let k = 0; k < n; k += 2) {
      const y = Y(avg[k]);
      if (base - y > 0.6) hatch += `M${Math.round(X(k) * 10) / 10} ${base}V${Math.round(y * 10) / 10}`;
    }
    body += `<path class="st" d="${hatch}" stroke-width="${wide ? 1.1 : 0.8}"/>`;
    const ridge = smooth(avg.map((v, k) => [X(k), Y(v)]).filter((_, k) => k % 2 === 0 || k === n - 1));
    body += `<path class="sa" d="${ridge}" fill="none" stroke-width="1.4" stroke-linejoin="round"/>`;
    body += `<path class="sh" d="M0 ${base + 0.5}H${w}" stroke-width="1"/>`;
    // month ticks
    days.forEach(([date], k) => {
      if (!date.endsWith('-01')) return;
      const m = +date.slice(5, 7) - 1;
      body += `<path class="sf" d="M${Math.round(X(k))} ${base}v4" stroke-width="1"/>`;
      if ((wide || m % 2 === 0) && X(k) + 3 + measure(MONTHS[m], 'mono', 8.5, 0.6) < w) body += doc.text(MONTHS[m], { f: 'mono', size: 8.5, x: X(k) + 3, y: base + 16, cls: 'f', ls: 0.6 });
    });
    // the summit of the year
    const px = X(peakAt); const py = Y(avg[peakAt]);
    body += tri(px, py - 7, 'a', 4);
    const note = `${section.peak} · ${peakWeek}`;
    const nw = measure(note, 'sans', 11);
    const nx = px + 10 + nw > w ? px - 10 - nw : px + 10;
    body += doc.text(note, { size: 11, x: nx, y: py - 4, cls: 'm' });
    return doc.svg({ w, h: base + 24, label: `${stats.contributions} ${section.total}`, body, variant });
  });
}

// ---------------------------------------------------------------- footer
emit('footer', ({ variant, wide }) => {
  const doc = new Doc();
  const w = wide ? W : N;
  const text = `${config.footer} · ${today.slice(0, 4)}`;
  const tw = measure(text, 'mono', 9.5, 1.2);
  const gap = tw / 2 + 18;
  const wave = (from, to) => {
    const pts = [];
    for (let x = from; x <= to; x += 6) pts.push([x, 22 + Math.sin(x / 19) * 2.2 * Math.min(1, (Math.min(x - from, to - x) / 60))]);
    return smooth(pts);
  };
  let body = `<path class="sh" fill="none" stroke-width="1" d="${wave(0, w / 2 - gap)}${wave(w / 2 + gap, w)}"/>`;
  body += doc.text(text, { f: 'mono', size: 9.5, x: w / 2, y: 25.5, cls: 'f', anchor: 'middle', ls: 1.2 });
  body += doc.text(`REFRESHED ${today}`, { f: 'mono', size: 8, x: w / 2, y: 46, cls: 'f', anchor: 'middle', ls: 1 });
  return doc.svg({ w, h: 54, label: text, body, variant });
});

// ---------------------------------------------------------------- README
const readme = [];
let base = './assets/';
if (pin) {
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  base = `https://raw.githubusercontent.com/${config.user}/${config.user}/${sha}/assets/`;
}
const picture = (name, alt, { narrow = true, height } = {}) => {
  const size = height ? `height="${height}"` : 'width="100%"';
  const sources = (narrow ? `<source media="(max-width: 600px)" srcset="${base}${name}-narrow.svg">` : '')
    + `<source media="(prefers-color-scheme: dark)" srcset="${base}${name}-dark.svg">`;
  return `<picture>${sources}<img src="${base}${name}-light.svg" alt="${esc(alt)}" ${size}></picture>`;
};
const link = (href, inner) => `<a href="${esc(href)}">${inner}</a>`;
const gh = (full) => `https://github.com/${full}`;

readme.push('<!-- Generated by scripts/render.mjs from data/config.json. Edit the config, not this file. -->');
readme.push('');
readme.push(`<p>\n  ${picture('hero', `${config.name} · ${config.user} — ${config.taglineZh.replace('\n', '')} ${config.taglineEn}`)}\n</p>`);

for (const section of config.sections) {
  readme.push('');
  if (section.featured) {
    const f = section.featured;
    label(section, `★ ${fmt(repo(f.repo).stars)}`);
    featured(section);
    const slug = short(f.repo).toLowerCase();
    readme.push(`<p>\n  ${picture(`label-${section.id}`, `${section.zh} · ${section.en}`)}\n  ${link(gh(f.repo), picture(`featured-${slug}`, `${short(f.repo)}: ${f.zh} ${f.en}`))}\n</p>`);
    readme.push('');
    readme.push(f.links.map((l) => (l.strong ? `**[${l.text}](${l.href})**` : `[${l.text}](${l.href})`)).join(' · '));
  } else if (section.works) {
    const total = section.works.reduce((s, w) => s + repo(w.repo).stars, 0);
    label(section, `★ ${fmt(total)}`);
    const rows = section.works.map((w, k) => {
      work(w, k);
      return `  ${link(gh(w.repo), picture(`work-${short(w.repo).toLowerCase()}`, `${short(w.repo)}: ${w.zh} ${w.en}`))}`;
    });
    readme.push(`<p>\n  ${picture(`label-${section.id}`, `${section.zh} · ${section.en}`)}\n${rows.join('\n')}\n</p>`);
  } else if (section.groups) {
    label(section);
    const parts = [`<p>\n  ${picture(`label-${section.id}`, `${section.zh} · ${section.en}`)}\n</p>`];
    section.groups.forEach((g, gi) => {
      const chips = [picture(`chip-${textChip(`label-${gi}`, g.label)}`, g.label, { narrow: false, height: H })];
      for (const full of g.repos) chips.push(link(gh(full), picture(`chip-${repoChip(full)}`, `${full} ★${repo(full).stars}`, { narrow: false, height: H })));
      if (g.merged) {
        const q = `https://github.com/search?q=${encodeURIComponent(`is:pr author:${config.user} is:merged -user:${config.user}`)}&type=pullrequests`;
        const text = `${stats.mergedTotal} ${g.merged} ↗`;
        chips.push(link(q, picture(`chip-${textChip('merged', text, { accent: true })}`, text, { narrow: false, height: H })));
      }
      parts.push(`<p>\n  ${chips.join('\n  ')}\n</p>`);
    });
    readme.push(parts.join('\n'));
  } else if (section.id === 'year') {
    label(section);
    year(section);
    readme.push(`<p>\n  ${picture(`label-${section.id}`, `${section.zh} · ${section.en}`)}\n  ${picture('year', `${stats.contributions} ${section.total}`)}\n</p>`);
  }
}
readme.push('');
readme.push(`<p>\n  ${picture('footer', config.footer)}\n</p>`);

// ---------------------------------------------------------------- write
const assets = new URL('assets/', root);
await rm(assets, { recursive: true, force: true });
await mkdir(assets, { recursive: true });
let bytes = 0;
for (const [name, svg] of files) {
  await writeFile(new URL(name, assets), svg);
  bytes += svg.length;
}
await writeFile(new URL('README.md', root), `${readme.join('\n')}\n`);
console.log(`render: ${files.size} SVGs (${Math.round(bytes / 1024)} KB)${pin ? ', README pinned' : ''}`);
