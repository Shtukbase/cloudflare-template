/*
---
name: fix-follows
title: "Rewrite the old page path design/conventions/component-library in follows as the package design-components@^0.1 (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-follows [--apply]`: repairs DSC-R07 in a follower's folder (the working folder): the entry
// design/conventions/component-library in the follows of package.md becomes design-components@^0.1 (dropped instead
// when design-components is already named). Without --apply it prints what it would change; a second run changes
// nothing.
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
