// generators/types-from-schema: a JSON Schema (.json, .yaml) or a collection page (.md, its `properties:` fields
// schema) to a TypeScript file of types. Dry run unless --apply; --check exits 1 when the file is stale.
//   bun actions/types-from-schema.ts --source <schema> --out <file.ts> [--name <Type>] [--apply | --check]
import { basename, resolve } from 'node:path';
import { main, pascal, readData, readFrontMatter, type Generator } from '../src/core.ts';
import { fieldsToTs, schemaToTs, type Schema } from '../src/schema-ts.ts';

export const typesFromSchema: Generator = {
  name: 'types-from-schema',
  required: ['source', 'out'],
  generate(params, cwd) {
    const source = String(params.source);
    const abs = resolve(cwd, source);
    if (source.endsWith('.md')) {
      const page = readFrontMatter(abs);
      const name = String(params.name ?? pascal(String(page.itemType ?? basename(source))));
      return [{ path: String(params.out), text: fieldsToTs(page, name) }];
    }
    const schema = readData(abs) as Schema;
    const name = String(params.name ?? pascal(basename(source)));
    return [{ path: String(params.out), text: schemaToTs(schema, name) }];
  },
};

if (import.meta.main) main(typesFromSchema);
