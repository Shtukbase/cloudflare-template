/*
---
name: new-contract
title: "Lay a new contract, whole and small: types, five cases, a follower in memory that passes them and the ways to break it, the brief and rule pages (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-contract <id> [--name n] [--family f] [--prefix P] [--apply]`: lays `<id>/` in the working folder (a packages
// root) as a follower of std-contract. It never overwrites a file; without --apply it prints what it would create; a
// second run prints nothing. A follower then gets its adapter with std-implementation's fix-adapter.
import { join } from 'node:path';
import { helperArgs, ID, lay, readText, splitPage } from '../../std-standard/lib/kit.ts';
import { contractFiles, contractOptions, familyIssue } from '../lib/scaffold.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
const issue = options.family === undefined ? undefined : familyIssue(options.family);
if (!id || positionals.length > 1 || !ID.test(id) || issue) {
  if (issue) console.error(`new-contract: ${issue}`);
  console.error('usage: new-contract <id> [--name n] [--family f] [--prefix P] [--apply]');
  process.exit(2);
}
const o = contractOptions(id, {
  ...(options.name ? { name: options.name } : {}),
  ...(options.family ? { family: options.family } : {}),
  ...(options.prefix ? { prefix: options.prefix } : {}),
});
const version = splitPage(readText(join(import.meta.dir, '../package.md')) ?? '')?.header.version;
const files = new Map([...contractFiles(o, version && String(version))].map(([p, t]) => [`${id}/${p}`, t]));
lay(process.cwd(), files, apply, `name the things and the methods of the subject in ${id}/src/index.ts, then change conformance/suite.ts and conformance/fake.ts with bun test green; at the end bun ../std-contract/actions/doctor.ts ${id}`);
