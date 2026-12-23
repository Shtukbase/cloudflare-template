/*
---
name: new-contour
title: "Lay a contour page and its phase pages from flags or JSON, with fill: markers for the texts (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-contour --collection /leads --phases new,qualified,won [--name leads] [--title T] [--stage-field status]
// [--entry new] [--apply]`, or the same as `--json '{...}'` (phases may be a list of {name, title, category, next}),
// `--params file.json` or the automation input SHTUK_INPUT. Run in a package's folder: lays the contour page
// pages/<layer>/contours/<name>.md (the layer is the first part of the collection's address) and one phase page per
// phase in the folder beside it; a list of names moves each phase to the next. It never overwrites a page; without
// --apply it prints what it would create; a second run prints nothing.
import { lay } from '../../std-standard/lib/kit.ts';
import { parseParams } from '../../generators/src/core.ts';
import { contourText, phasesOf, phaseText, type ContourSpec } from '../lib/contour-page.ts';

const ADDR = /^\/[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;

/** The pages of a new contour as paths under the package folder, or an error message. */
export function newContour(params: Record<string, unknown>): Map<string, string> | string {
  const s = (k: string) => (params[k] === undefined || params[k] === true ? undefined : String(params[k]));
  const collection = s('collection')?.replace(/\/+$/, '');
  if (!collection || !ADDR.test(collection)) return 'new-contour: --collection is the address of a collection, such as /leads';
  const phases = phasesOf(params.phases);
  if (!phases.length || phases.some((p) => !/^[a-z0-9][a-z0-9-]*$/.test(p.name))) return 'new-contour: --phases is a list of phase names (a,b,c) in lower case';
  const parts = collection.split('/').filter(Boolean);
  const name = s('name') ?? parts[parts.length - 1];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return 'new-contour: --name is lower-case letters, digits and -';
  const at = `/${parts[0]}/contours/${name}`;
  const entry = s('entry');
  if (entry && !phases.some((p) => p.name === entry)) return `new-contour: --entry ${entry} is not one of the phases`;
  const spec: ContourSpec = { at, collection, title: s('title'), stageField: s('stageField'), entry, phases };
  const files = new Map<string, string>([[`pages${at}.md`, contourText(spec)]]);
  for (const p of phases) files.set(`pages${at}/${p.name}.md`, phaseText(at, p));
  return files;
}

if (import.meta.main) {
  const cwd = process.cwd();
  const { params, mode } = parseParams(process.argv.slice(2), process.env, cwd);
  const files = newContour(params);
  if (typeof files === 'string') {
    console.error(files);
    process.exit(2);
  }
  lay(cwd, files, mode === 'apply', 'replace the fill: markers, then run bun ../contours/actions/doctor.ts .');
}
