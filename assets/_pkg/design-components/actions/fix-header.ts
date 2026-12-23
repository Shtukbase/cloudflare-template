/*
---
name: fix-header
title: "Lay a header on each component file that has none, from its path, with fill: markers (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-header [--apply] [file]...`: repairs DSC-R06 in a follower's folder (the working folder): every HTML component
// file of its libraries (or only the files named, as paths under the folder) that has no header comment gets one at
// its top: the id from the component's folder, the level from the folder above it, the title from the id, the
// description as a fill: marker, empty uses, parts, status and controls, the state default. A header that is there but
// does not parse is left for a person. Without --apply it prints what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, type Edit } from '../../std-standard/lib/kit.ts';
import { headerless } from '../standard/check.ts';
import { componentHeader, isLevel } from '../lib/skeleton.ts';

/** The header a component file at `file` (a path under pages/) gets, or undefined when its path names no level. */
export function headerFor(file: string): string | undefined {
  const parts = file.split('/');
  const id = parts[parts.length - 2];
  const level = parts[parts.length - 3];
  if (!file.endsWith('.html') || !id || !level || !isLevel(level) || !/^[a-z0-9][a-z0-9-]*$/.test(id)) return undefined;
  return componentHeader({ id, level, states: ['default'] });
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const edits: Edit[] = [];
  for (const { file, absent } of headerless(join(cwd, 'pages'))) {
    const rel = `pages/${file}`;
    if (!absent || (only.size && !only.has(rel))) continue;
    const head = headerFor(file);
    const text = readText(join(cwd, rel));
    if (!head || text === undefined) continue;
    edits.push({ path: rel, text: `${head}${text}`, what: 'lay the header from the path' });
  }
  applyEdits(cwd, edits, apply);
}
