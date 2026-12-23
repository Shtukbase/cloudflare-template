/*
---
name: fix-svg
title: "Drop what the SVG contract refuses from each drawing of a set, when that makes it valid (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-svg [--apply] [file]...`: repairs ICN-R06 in a follower's folder (the working folder): every drawing of its
// sets (or only the files named, as paths under the folder) that the SVG contract refuses is rewritten by the
// sanitizer of icons (lib/svg.ts), but only when the result passes the contract; a drawing that stays invalid (too
// large, or empty once cleaned) is left for a person. Without --apply it prints what it would change; a second run
// changes nothing.
import { applyEdits, helperArgs, type Edit } from '../../std-standard/lib/kit.ts';
import { setFiles } from '../lib/registry.ts';
import { sanitize, validate } from '../lib/svg.ts';
import { MAX_BYTES, readUnder, setsOf } from '../standard/check.ts';

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const { sets, pages } = setsOf(cwd);
  const read = readUnder(pages);
  const edits: Edit[] = [];
  for (const set of sets) {
    for (const svg of setFiles(pages, set)) {
      const rel = `pages${svg}`;
      if (only.size && !only.has(rel)) continue;
      const src = read(svg) ?? '';
      if (!validate(src, MAX_BYTES).some((x) => x.level === 'error')) continue;
      const clean = sanitize(src);
      if (clean === src || validate(clean, MAX_BYTES).some((x) => x.level === 'error')) continue;
      edits.push({ path: rel, text: clean, what: 'drop what the SVG contract refuses' });
    }
  }
  applyEdits(cwd, edits, apply);
}
