/*
---
name: new
title: "Lay a new icon set package: package.md, the registry and one drawing with its record, with fill: markers (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new <id> [--icon <name>] [--apply]`: lays `<id>/` in the working folder (a packages root) as a follower of icons:
// package.md and icon.svg (std-package's form, follows icons), pages/design/<id>/registry.json and one placeholder
// drawing pages/design/<id>/flat/<icon>.svg (default: star) with its record. It never overwrites a file; without
// --apply it prints what it would create; a second run prints nothing.
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';
import { RANGE } from '../standard/check.ts';
import { placeholder, recordOf } from './new-icon.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
const icon = options.icon ?? 'star';
if (!id || !ID.test(id) || !ID.test(icon)) {
  console.error('usage: new <id> [--icon <name>] [--apply]; ids are lower-case letters, digits and -');
  process.exit(2);
}
const viewBox = '0 0 96 96';
const registry = { version: 1, set: id, viewBox, icons: [recordOf(id, icon, {})] };
const files = new Map([...followerFiles(id, [RANGE])].map(([p, t]) => [`${id}/${p}`, t]));
files.set(`${id}/pages/design/${id}/registry.json`, `${JSON.stringify(registry, null, 2)}\n`);
files.set(`${id}/pages/design/${id}/flat/${icon}.svg`, placeholder(viewBox));
lay(process.cwd(), files, apply, `draw the icons, replace the fill: markers, then run bun ../icons/actions/doctor.ts ${id}`);
