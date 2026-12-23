// shtuk run shtukbase-icons import <file.svg> --name <name> [--write]
// Brings a drawing into the set without redrawing it: groups dissolved, style attributes made attributes, an app tile
// dropped (white lines on it take its colour), every colour snapped to the palette of style 79. Prints the result and
// what changed; --write puts it in /design/shtukbase-icons/flat/<name>.svg and prints the record to add to the registry.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { search } from '../../icons/lib/registry.ts';
import { checkFlat } from '../lib/style-check.ts';
import { BASE_STYLE, R, SET_DIR, registry, styleById } from '../lib/sbicons.ts';

const root = process.cwd();
const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '--name');
const ni = args.indexOf('--name');
const name = ni >= 0 ? args[ni + 1] : '';
if (!file || !name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
  console.log('usage: shtuk run shtukbase-icons import <file.svg> --name <kebab-name> [--write]');
  process.exit(2);
}
const style = styleById(root, BASE_STYLE);
const { svg, notes } = R.canonical(readFileSync(resolve(root, file), 'utf8'), style.rawPalette);
for (const n of notes) console.log(`- ${n}`);
const left = checkFlat(svg, style.rawPalette);
for (const f of left) console.log(`! ${f}`);
const reg = registry(root);
if (reg.icons.some((r) => r.name === name)) console.log(`! the name "${name}" is taken in the registry: one meaning, one icon`);
const near = search(reg, name.replace(/-/g, ' '), 5);
if (near.length) console.log(`Near by meaning (reuse one if it means the same): ${near.map((h) => `${h.rec.name} (${h.rec.description})`).join('; ')}`);
const target = `${SET_DIR}/flat/${name}.svg`;
if (args.includes('--write')) {
  const a = join(root, target.slice(1));
  if (existsSync(a)) { console.log(`! ${target} exists; not overwritten`); process.exit(1); }
  mkdirSync(dirname(a), { recursive: true });
  writeFileSync(a, svg);
  console.log(`wrote ${target}. Add its record to ${SET_DIR}/registry.json:`);
  console.log(JSON.stringify({ name, file: target, description: '<one line: what it draws>', use: '<where it fits>', avoid: '<where it does not>', aliases: [], group: '<colour group>', added: { date: new Date().toISOString().slice(0, 10), by: '<you>', from: file, why: '<why the near ones did not fit>' } }, null, 2));
  console.log('Then: shtuk run shtukbase-icons build, shtuk run icons lens, shtuk check.');
} else console.log(svg);
