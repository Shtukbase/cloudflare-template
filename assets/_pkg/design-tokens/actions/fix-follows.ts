/*
---
name: fix-follows
title: "Rewrite the old page path design/conventions/style in follows as the package design-tokens@^0.2 (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-follows [--apply]`: repairs DTK-R11 in a follower's folder (the working folder): the entry
// design/conventions/style in the follows of package.md becomes design-tokens@^0.2 (dropped instead when design-tokens
// is already named). Without --apply it prints what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, renameFollows } from '../../std-standard/lib/kit.ts';
import { CONVENTION, RANGE } from '../standard/check.ts';

if (import.meta.main) {
  const { apply } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const text = readText(join(cwd, 'package.md')) ?? '';
  const next = renameFollows(text, CONVENTION, RANGE);
  applyEdits(cwd, next === text ? [] : [{ path: 'package.md', text: next, what: `follows: ${CONVENTION} -> ${RANGE}` }], apply);
}
