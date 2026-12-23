/*
---
name: new-icon
title: "Add an icon to a set from flags or JSON: a placeholder drawing and its registry record with fill: markers (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-icon --name <name> [--set <set>] [--description D] [--use U] [--aliases a,b] [--apply]`, or the same as
// `--json '{...}'`, `--params file.json` or the automation input SHTUK_INPUT. Run in an icon set package's folder: lays
// pages/design/<set>/flat/<name>.svg (a placeholder that keeps the SVG contract, for the drawing to replace) and adds
// its record to the set's registry.json when no record names it; what is not given is a fill: marker. The set is the
// only one of the package unless --set. It never overwrites a drawing; without --apply it prints what it would do; a
// second run prints nothing.
import { join } from 'node:path';
import { applyEdits, lay, readText } from '../../std-standard/lib/kit.ts';
import { parseParams } from '../../generators/src/core.ts';
import { NAME_RE, type IconRecord, type Registry } from '../lib/registry.ts';

/** A placeholder drawing: one circle in the set's viewBox, valid by the SVG contract. */
export function placeholder(viewBox = '0 0 96 96'): string {
  const [, , w = 96, h = 96] = viewBox.split(/\s+/).map(Number);
  const r = Math.round(Math.min(w, h) * 0.4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n<circle cx="${w / 2}" cy="${h / 2}" r="${r}" fill="#4D8FD7"/>\n</svg>\n`;
}

/** The record of a new icon. */
export function recordOf(set: string, name: string, o: { description?: string; use?: string; aliases?: string[] }): IconRecord {
  return {
    name, file: `/design/${set}/flat/${name}.svg`,
    description: o.description?.trim() || 'fill: one line: what it draws', use: o.use?.trim() || 'fill: where it fits',
    ...(o.aliases?.length ? { aliases: o.aliases } : {}),
  };
}

if (import.meta.main) {
  const cwd = process.cwd();
  const { params, mode } = parseParams(process.argv.slice(2), process.env, cwd);
  const s = (k: string) => (params[k] === undefined || params[k] === true ? undefined : String(params[k]));
  const name = s('name');
  if (!name || !NAME_RE.test(name)) {
    console.error('new-icon: --name is kebab-case');
    process.exit(2);
  }
  const { readdirSync, existsSync } = await import('node:fs');
  const design = join(cwd, 'pages', 'design');
  const sets = existsSync(design) ? readdirSync(design).filter((d) => existsSync(join(design, d, 'registry.json'))).sort() : [];
  const set = s('set') ?? (sets.length === 1 ? sets[0] : undefined);
  if (!set || !sets.includes(set)) {
    console.error(`new-icon: give --set, one of: ${sets.join(', ') || '(no set with a registry.json under pages/design/)'}`);
    process.exit(2);
  }
  const regPath = `pages/design/${set}/registry.json`;
  const text = readText(join(cwd, regPath)) ?? '{"icons": []}';
  const registry = JSON.parse(text) as Registry;
  const aliases = params.aliases === undefined ? [] : (Array.isArray(params.aliases) ? params.aliases.map(String) : String(params.aliases).split(',')).map((a) => a.trim()).filter(Boolean);
  const apply = mode === 'apply';
  lay(cwd, new Map([[`pages/design/${set}/flat/${name}.svg`, placeholder(registry.viewBox)]]), apply, `draw pages/design/${set}/flat/${name}.svg, replace the fill: markers, then run bun ../icons/actions/doctor.ts .`);
  if (!registry.icons.some((r) => r?.name === name)) {
    const next = { ...registry, icons: [...registry.icons, recordOf(set, name, { description: s('description'), use: s('use'), aliases })] };
    applyEdits(cwd, [{ path: regPath, text: `${JSON.stringify(next, null, 2)}\n`, what: `add the record ${name}` }], apply);
  }
}
