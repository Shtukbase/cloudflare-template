// shtuk run shtukbase-icons sticker <flat-folder> --out <folder> [--style 79h] [--check]
// Renders a base's own flat drawings (the pictures of its cards) as stickers: every colour snapped to the palette of
// style 79, then the outline, the white rim and the soft shadow of the style (79h, the half sticker for cards, by
// default). A card never shows a flat drawing: the lens build refuses one (the kit's art check). Reuse an icon of the
// registry first (agents.md); this action is for pictures that belong to one base.
// --check: writes nothing; exit code 1 when a sticker is missing or stale.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { R, setStyles, styleById } from '../lib/sbicons.ts';

const args = process.argv.slice(2);
const opt = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const src = args.find((a, i) => !a.startsWith('-') && !['--out', '--style'].includes(args[i - 1] ?? ''));
const outArg = opt('--out');
if (!src || !outArg) {
  console.log('usage: shtuk run shtukbase-icons sticker <flat-folder> --out <folder> [--style 79h] [--check]');
  process.exit(2);
}
// The styles of the set: the project's when the package is installed there, else the package's own pages.
const root = setStyles(process.cwd()).length ? process.cwd() : join(import.meta.dir, '..', 'pages');
const style = styleById(root, opt('--style') ?? '79h');
const from = resolve(process.cwd(), src);
const out = resolve(process.cwd(), outArg);
const files = readdirSync(from).filter((f) => f.endsWith('.svg')).sort();
const stale: string[] = [];
for (const f of files) {
  const { svg } = R.canonical(readFileSync(join(from, f), 'utf8'), style.rawPalette);
  const text = R.render(svg, style.render, style.rawPalette, { idPrefix: `${basename(f, '.svg')}-` });
  const p = join(out, f);
  if (existsSync(p) && readFileSync(p, 'utf8') === text) continue;
  stale.push(f);
  if (!args.includes('--check')) { mkdirSync(out, { recursive: true }); writeFileSync(p, text); }
}
if (args.includes('--check')) {
  if (stale.length) { console.log(`${stale.length} sticker(s) missing or stale in ${outArg}: ${stale.slice(0, 8).join(', ')} → run without --check`); process.exitCode = 1; }
  else console.log(`${files.length} stickers in style ${style.id} are fresh in ${outArg}`);
} else console.log(`style ${style.id}: ${files.length} drawing(s) → ${outArg}; ${stale.length} file(s) written`);
