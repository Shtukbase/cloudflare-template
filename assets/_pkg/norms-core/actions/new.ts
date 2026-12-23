/*
---
name: new
title: "Lay a new package that lays norms: package.md and one rule page, with fill: markers (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new <id> [--prefix ABC] [--apply]`: lays `<id>/` in the working folder (a packages root) as a follower of norms-core:
// package.md and icon.svg (std-package's form) and the rule page pages/norms/rules/<id>/<PREFIX>-R01.md, every text
// left as a fill: marker. The prefix is --prefix, or the initials of the id. It never overwrites a file; without
// --apply it prints what it would create; a second run prints nothing.
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';
import { rulePageText } from '../lib/rule-page.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
const prefix = (options.prefix ?? (id ?? '').split('-').map((w) => w.charAt(0)).join('')).toUpperCase();
if (!id || !ID.test(id) || !/^[A-Z][A-Z0-9]*$/.test(prefix)) {
  console.error('usage: new <id> [--prefix ABC] [--apply]; the id is lower-case letters, digits and -; the prefix capitals');
  process.exit(2);
}
const files = new Map([...followerFiles(id, ['norms-core@^0.2'])].map(([p, t]) => [`${id}/${p}`, t]));
files.set(`${id}/pages/norms/rules/${id}/${prefix}-R01.md`, rulePageText({ id: `${prefix}-R01`, pkg: id }));
lay(process.cwd(), files, apply, `replace the fill: markers, then run bun ../norms-core/actions/doctor.ts ${id}`);
