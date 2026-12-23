/*
---
name: new
title: "Lay a new package that lays a collection: a record schema, the collection page generated from it and a sample record (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new <id> [--collection <name>] [--apply]`: lays `<id>/` in the working folder (a packages root) as a follower of
// collections: package.md and icon.svg (std-package's form), the record schema schemas/<name>.schema.json, the sample
// record pages/<name>/sample.md, and the collection page pages/<name>.md, which generators/collection-from-schema
// writes from the schema (so that a later change of the schema is one run of that generator). The collection is
// --collection, or the last word of the id. It never overwrites a file; without --apply it prints what it would
// create; a second run prints nothing.
import { join } from 'node:path';
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';
import { apply as runGenerator, pascal } from '../../generators/src/core.ts';
import { collectionFromSchema } from '../../generators/actions/collection-from-schema.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
const name = options.collection ?? (id ?? '').split('-').pop() ?? '';
if (!id || !ID.test(id) || !ID.test(name)) {
  console.error('usage: new <id> [--collection <name>] [--apply]; ids are lower-case letters, digits and -');
  process.exit(2);
}
const item = pascal(name.replace(/s$/, ''));
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: item,
  type: 'object',
  required: ['status'],
  properties: {
    status: { type: 'string', enum: ['new', 'active', 'done'], description: 'Status' },
    notes: { type: 'string', description: 'Notes' },
  },
};
const source = `schemas/${name}.schema.json`;
const out = `pages/${name}.md`;
const files = new Map([...followerFiles(id, ['collections@^0.2'])].map(([p, t]) => [`${id}/${p}`, t]));
files.set(`${id}/${source}`, `${JSON.stringify(schema, null, 2)}\n`);
files.set(`${id}/pages/${name}/sample.md`, `---\ntype: ${item}\ntitle: "fill: the title of a sample ${item}"\nstatus: new\n---\n\nfill: a sample record: what one ${item} holds, written as a real one would be.\n`);

const next = `edit ${id}/${source} and run (cd ${id} && bun ../generators/actions/collection-from-schema.ts --source ${source} --out ${out} --item-type ${item} --apply), replace the fill: markers, then bun ../collections/actions/doctor.ts ${id}`;
lay(process.cwd(), files, apply, next);
const params = { source, out, itemType: item };
const report = await runGenerator(collectionFromSchema, params, apply ? 'apply' : 'dry-run', join(process.cwd(), id)).catch(() => null);
if (!apply && !report) console.log(`${id}/${out}: would: create (generators/collection-from-schema from ${source})`);
else for (const f of report?.files ?? []) if (f.state === 'create') console.log(`${id}/${f.path}: ${apply ? 'done' : 'would'}: create (generators/collection-from-schema)`);
