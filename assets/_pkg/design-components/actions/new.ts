/*
---
name: new
title: "Lay a new HTML component library: package.md and one primitive component, with fill: markers (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new <id> [--component button] [--apply]`: lays `<id>/` in the working folder (a packages root) as a follower of
// design-components: package.md and icon.svg (std-package's form, follows design-components) and one primitive
// component pages/design/<id>/components/primitive/<component>/ (default: button) with its header, a template for its
// state and CSS coloured by tokens. It never overwrites a file; without --apply it prints what it would create; a
// second run prints nothing.
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';
import { RANGE } from '../standard/check.ts';
import { componentCss, componentDir, componentHtml } from '../lib/skeleton.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
const component = options.component ?? 'button';
if (!id || !ID.test(id) || !ID.test(component)) {
  console.error('usage: new <id> [--component <id>] [--apply]; ids are lower-case letters, digits and -');
  process.exit(2);
}
const o = { id: component, level: 'primitive' as const };
const page = `${componentDir(id, o)}/${component}.html`;
const files = new Map([...followerFiles(id, [RANGE], { contributes: `\n  - {page: ${component}, file: ${page}}` })].map(([p, t]) => [`${id}/${p}`, t]));
files.set(`${id}/${page}`, componentHtml(o));
files.set(`${id}/${componentDir(id, o)}/${component}.css`, componentCss(o));
lay(process.cwd(), files, apply, `replace the fill: markers, then run bun ../design-components/actions/doctor.ts ${id}`);
