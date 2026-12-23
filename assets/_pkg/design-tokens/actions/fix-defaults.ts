/*
---
name: fix-defaults
title: "Write the contract's defaults of the optional names a stylesheet leaves out into it, to change later (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-defaults [--apply] [stylesheet]...`: repairs DTK-R08 in a follower's folder (the working folder): every
// stylesheet a `style` contribution names (or only those named) that leaves out optional --sb- names of the token
// contract gets a `:root { ... }` block at its end with the contract's defaults for exactly those names. The look does
// not change (those defaults applied already); the values are now the style's own to change. CSS built from tokens is
// left alone: there the tokens are the place. Without --apply it prints what it would change; a second run changes
// nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, splitPage, type Edit } from '../../std-standard/lib/kit.ts';
import { defaultsCss, fallbacks, readContract } from '../lib/contract.ts';
import { stylesheets } from '../standard/check.ts';

const NOTE = '/* The defaults of the token contract v1 for the optional names, written in by design-tokens/fix-defaults: change them to fit the style. */';

/** The stylesheet with the defaults of the names it leaves out added; the same text when it leaves none out. */
export function withDefaults(css: string, contract = readContract(join(import.meta.dir, '..', 'pages'))): string {
  const block = defaultsCss(fallbacks(css, contract), contract);
  return block ? `${css.replace(/\s*$/, '\n')}\n${NOTE}\n${block}` : css;
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const header = splitPage(readText(join(cwd, 'package.md')) ?? '')?.header ?? {};
  const edits: Edit[] = [];
  for (const { rel, built } of stylesheets(cwd, header)) {
    if (built || (positionals.length && !positionals.includes(rel))) continue;
    const css = readText(join(cwd, rel));
    if (css === undefined) continue;
    const next = withDefaults(css);
    if (next !== css) edits.push({ path: rel, text: next, what: 'write the defaults of the optional names it leaves out' });
  }
  applyEdits(cwd, edits, apply);
}
