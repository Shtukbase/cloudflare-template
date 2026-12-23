// generators/collection-from-schema: a JSON Schema of a record (.json, .yaml) to a collection page: the fields schema
// and the saved views (a table, and a board by a select or phase field). The page header is generated; its body is
// written once with a fill: marker and then kept. Dry run unless --apply; --check exits 1 when the header is stale.
//   bun actions/collection-from-schema.ts --source <schema> --out <page.md> [--title T] [--item-type T] [--items /path]
//     [--icon I] [--description D] [--board-by <field>|none] [--apply | --check]
import { basename, resolve } from 'node:path';
import { main, pascal, readData, slug, type Generator } from '../src/core.ts';
import { collectionOf } from '../src/collection.ts';
import type { Schema } from '../src/schema-ts.ts';

export const collectionFromSchema: Generator = {
  name: 'collection-from-schema',
  required: ['source', 'out'],
  generate(params, cwd) {
    const schema = readData(resolve(cwd, String(params.source))) as Schema;
    const out = String(params.out);
    const page = basename(out).replace(/\.md$/, '');
    const itemType = String(params.itemType ?? pascal(basename(String(params.source))));
    const title = String(params.title ?? page.charAt(0).toUpperCase() + page.slice(1).replace(/-/g, ' '));
    const { frontMatter, body } = collectionOf(schema, {
      title, itemType, items: String(params.items ?? `/${slug(page)}`),
      icon: params.icon === undefined ? undefined : String(params.icon),
      description: params.description === undefined ? undefined : String(params.description),
      boardBy: params.boardBy === undefined ? undefined : String(params.boardBy),
    });
    return [{ path: out, frontMatter, body }];
  },
};

if (import.meta.main) main(collectionFromSchema);
