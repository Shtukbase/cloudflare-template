/*
---
name: fix-registry
title: "Add a record for each drawing of a set that has none, and fill: markers for a description or a use a record lacks (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-registry [--apply] [set]...`: repairs ICN-R05 in a follower's folder (the working folder): for each set
// pages/design/<set>/registry.json (or only the sets named) every drawing in flat/ without a record gets one (the name
// from the file, the file, a description and a use as fill: markers), added in name order after the records, and a
// record without a description or a use gets a fill: marker for it. Names, aliases and duplicates are left for a
// person. The registry is written as JSON with two spaces. Without --apply it prints what it would change; a second
// run changes nothing.
import { applyEdits, helperArgs, type Edit } from '../../std-standard/lib/kit.ts';
import { setFiles, type IconRecord, type IconSet } from '../lib/registry.ts';
import { setsOf } from '../standard/check.ts';

/** The registry of a set with what it lacks added, and what was added. */
export function fixRegistry(set: IconSet, files: readonly string[]): { registry: IconSet['registry']; added: string[] } {
  const icons: IconRecord[] = set.registry.icons.map((r) => ({ ...r }));
  const added: string[] = [];
  for (const r of icons) {
    if (!r || !r.name) continue;
    if (!String(r.description ?? '').trim()) { r.description = 'fill: one line: what it draws'; added.push(`description of ${r.name}`); }
    if (!String(r.use ?? '').trim()) { r.use = 'fill: where it fits'; added.push(`use of ${r.name}`); }
  }
  const have = new Set(icons.map((r) => r?.file));
  for (const file of [...files].sort()) {
    if (have.has(file)) continue;
    const name = (file.split('/').pop() ?? '').replace(/\.svg$/i, '').toLowerCase();
    icons.push({ name, file, description: 'fill: one line: what it draws', use: 'fill: where it fits' });
    added.push(`record ${name}`);
  }
  return { registry: { ...set.registry, icons }, added };
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const { sets, pages } = setsOf(cwd);
  const edits: Edit[] = [];
  for (const set of sets) {
    if (positionals.length && !positionals.includes(set.id)) continue;
    const { registry, added } = fixRegistry(set, setFiles(pages, set));
    if (added.length) edits.push({ path: `pages${set.path}`, text: `${JSON.stringify(registry, null, 2)}\n`, what: `add ${added.join(', ')}` });
  }
  applyEdits(cwd, edits, apply);
}
