// Keeps data/glyphs.json current: the outline of every character the profile sets, so the SVGs
// look the same whatever fonts a visitor has (an <img> SVG cannot load web fonts).
// Chinese and running text: Noto Sans SC (Light / Regular / Medium). Labels and numbers:
// JetBrains Mono. Both are under the SIL Open Font License. The fonts are only downloaded
// (into .cache/, not committed) when the wording needs a character the cache doesn't have yet.
// Usage: node scripts/glyphs.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const NOTO = 'https://raw.githubusercontent.com/notofonts/noto-cjk/Sans2.004/Sans/SubsetOTF/SC';
const JBM = 'https://raw.githubusercontent.com/JetBrains/JetBrainsMono/v2.304/fonts/ttf';
export const FONTS = {
  light: { file: 'NotoSansSC-Light.otf', url: `${NOTO}/NotoSansSC-Light.otf` },
  sans: { file: 'NotoSansSC-Regular.otf', url: `${NOTO}/NotoSansSC-Regular.otf` },
  medium: { file: 'NotoSansSC-Medium.otf', url: `${NOTO}/NotoSansSC-Medium.otf` },
  mono: { file: 'JetBrainsMono-Regular.ttf', url: `${JBM}/JetBrainsMono-Regular.ttf` },
};

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const PUNCTUATION = '·—–…‘’“”©→↗×★';
const CHINESE_PUNCTUATION = '，。；：、！？（）《》「」～';
const config = await readFile(new URL('data/config.json', root), 'utf8');
const fromConfig = [...new Set([...config].filter((ch) => ch.codePointAt(0) > 0x7f))].join('');
const cjk = ASCII + PUNCTUATION + CHINESE_PUNCTUATION + fromConfig;
const wanted = { light: cjk, sans: cjk, medium: cjk, mono: ASCII + PUNCTUATION };

const cachePath = new URL('data/glyphs.json', root);
const cache = existsSync(cachePath) ? JSON.parse(await readFile(cachePath, 'utf8')) : {};
const missing = Object.fromEntries(Object.entries(wanted).map(([name, chars]) => {
  const font = cache[name]?.source === FONTS[name].url ? cache[name] : null;
  return [name, [...new Set(chars)].filter((ch) => !(font && (ch in font.glyphs || font.absent.includes(ch))))];
}));
if (Object.values(missing).every((list) => !list.length)) {
  console.log('glyphs: up to date');
  process.exit(0);
}

const { default: opentype } = await import('opentype.js');
const fontDir = new URL('.cache/fonts/', root);
await mkdir(fontDir, { recursive: true });
for (const [name, { file, url }] of Object.entries(FONTS)) {
  if (!missing[name].length) continue;
  const path = new URL(file, fontDir);
  if (!existsSync(path)) {
    console.log(`glyphs: downloading ${file}`);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
    await writeFile(path, Buffer.from(await r.arrayBuffer()));
  }
  const data = await readFile(path);
  const font = opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  if (cache[name]?.source !== url) {
    cache[name] = {
      source: url,
      upm: font.unitsPerEm,
      ascent: font.ascender,
      descent: font.descender,
      absent: [],
      glyphs: {},
    };
  }
  let added = 0;
  for (const ch of missing[name]) {
    const glyph = font.charToGlyph(ch);
    if (!glyph || glyph.index === 0) { cache[name].absent.push(ch); continue; }
    // Outline in font units, y pointing down from the baseline, as integers.
    const n = (v) => Math.round(v);
    const d = glyph.getPath(0, 0, font.unitsPerEm).commands.map((c) => {
      if (c.type === 'M' || c.type === 'L') return `${c.type}${n(c.x)} ${n(c.y)}`;
      if (c.type === 'Q') return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`;
      if (c.type === 'C') return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`;
      return 'Z';
    }).join('').replace(/ -/g, '-');
    cache[name].glyphs[ch] = [Math.round(glyph.advanceWidth), d];
    added += 1;
  }
  console.log(`glyphs: ${name} +${added}`);
}

// One glyph per line, so a change of wording shows up as a small diff.
const order = Object.keys(FONTS).filter((name) => cache[name]);
const lines = order.map((name) => {
  const font = cache[name];
  const glyphs = Object.entries(font.glyphs).sort(([a], [b]) => a.codePointAt(0) - b.codePointAt(0))
    .map(([ch, value]) => `   ${JSON.stringify(ch)}: ${JSON.stringify(value)}`).join(',\n');
  const head = ['source', 'upm', 'ascent', 'descent', 'absent'].map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(font[k])}`).join(',\n');
  return ` ${JSON.stringify(name)}: {\n${head},\n  "glyphs": {\n${glyphs}\n  }\n }`;
});
await writeFile(cachePath, `{\n${lines.join(',\n')}\n}\n`);
