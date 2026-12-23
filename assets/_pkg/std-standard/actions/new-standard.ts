/*
---
name: new-standard
title: "Lay a new standard with the whole kit: check, fix, scaffold, doctor, hook, judge rule, brief, rule pages, test (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-standard <id> [--name n] [--family f] [--prefix P] [--follows a,b] [--apply]`: lays `<id>/` in the working
// folder (a packages root) with every piece of the kit std-standard asks for; a fact only a person or an agent can
// give is a `fill:` marker, and the laid test stays red until none is left. It never overwrites a file; without
// --apply it prints what it would create; a second run prints nothing. `shtuk new standard <id>` runs it.
import { helperArgs, ID, lay } from '../lib/kit.ts';
import { kitFiles, kitOptions } from '../lib/scaffold.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
if (!id || positionals.length > 1 || !ID.test(id)) {
  console.error('usage: new-standard <id> [--name n] [--family f] [--prefix P] [--follows a,b] [--apply]; the id is lower-case letters, digits and -');
  process.exit(2);
}
const o = kitOptions(id, {
  ...(options.name ? { name: options.name } : {}),
  ...(options.family ? { family: options.family } : {}),
  ...(options.prefix ? { prefix: options.prefix } : {}),
  follows: (options.follows ?? '').split(',').map((f) => f.trim()).filter(Boolean),
});
const files = new Map([...kitFiles(o)].map(([p, t]) => [`${id}/${p}`, t]));
lay(process.cwd(), files, apply, `replace every fill: marker in ${id}/, then bun test in ${id}/ and bun std-standard/actions/doctor.ts ${id}`);
