/*
---
name: new-component
title: "Lay a component of an HTML library from flags or JSON: its HTML with header and states, and its CSS (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-component --id <id> --level primitive|composite|block|shell|page [--lib <library>] [--title T]
// [--description D] [--uses a,b] [--states default,hover] [--apply]`, or the same as `--json '{...}'`,
// `--params file.json` or the automation input SHTUK_INPUT. Run in a library package's folder: lays
// pages/design/<lib>/components/<level>/<id>/<id>.html and <id>.css (the library is the package id unless --lib).
// It never overwrites a file; without --apply it prints what it would create; a second run prints nothing.
import { join } from 'node:path';
import { lay, readText, splitPage } from '../../std-standard/lib/kit.ts';
import { parseParams } from '../../generators/src/core.ts';
import { componentCss, componentDir, componentHtml, isLevel, type ComponentOptions } from '../lib/skeleton.ts';

const KEBAB = /^[a-z0-9][a-z0-9-]*$/;
const words = (v: unknown) => (Array.isArray(v) ? v.map(String) : v === undefined || v === true ? [] : String(v).split(',')).map((s) => s.trim()).filter(Boolean);

/** The files of a new component under the package folder, or an error message. */
export function newComponent(params: Record<string, unknown>, cwd: string): Map<string, string> | string {
  const s = (k: string) => (params[k] === undefined || params[k] === true ? undefined : String(params[k]));
  const id = s('id');
  const level = s('level') ?? 'primitive';
  if (!id || !KEBAB.test(id)) return 'new-component: --id is kebab-case';
  if (!isLevel(level)) return 'new-component: --level is primitive, composite, block, shell or page';
  let lib = s('lib');
  if (!lib) {
    try {
      lib = String(splitPage(readText(join(cwd, 'package.md')) ?? '')?.header.id ?? '');
    } catch {
      lib = '';
    }
  }
  if (!lib || !KEBAB.test(lib)) return 'new-component: run it in a library package folder, or give --lib <library>';
  const uses = params.uses === undefined ? [] : words(params.uses);
  const states = params.states === undefined ? ['default'] : words(params.states);
  const o: ComponentOptions = { id, level, title: s('title'), description: s('description'), uses, states: states.length ? states : ['default'] };
  const dir = componentDir(lib, o);
  return new Map([[`${dir}/${id}.html`, componentHtml(o)], [`${dir}/${id}.css`, componentCss(o)]]);
}

if (import.meta.main) {
  const cwd = process.cwd();
  const { params, mode } = parseParams(process.argv.slice(2), process.env, cwd);
  const files = newComponent(params, cwd);
  if (typeof files === 'string') {
    console.error(files);
    process.exit(2);
  }
  lay(cwd, files, mode === 'apply', 'replace the fill: markers, then run bun ../design-components/actions/doctor.ts .');
}
