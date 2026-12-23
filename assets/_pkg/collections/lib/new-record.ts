// The scaffold of one record of a collection: the page goes where the project keeps its records of that type, or into
// the folder the standard names when it keeps none yet. Used by the `new` actions of tasks, agents, runs, automations.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { applyEdits, helperArgs } from '../../std-standard/lib/kit.ts';
import { Project } from '../checks/lib/speclib.ts';

export type NewRecord = {
  /** What the usage line shows after the name. */
  usage: string;
  /** The type key the project's collection is found by, and the folder when there is none. */
  key: string; folder: string;
  /** The header from the options, or what is wrong with them. */
  head(options: Record<string, string>, name: string): Record<string, unknown> | string;
  body: string; what: string;
};

export function newRecord(spec: NewRecord, argv = process.argv.slice(2), root = process.cwd()): void {
  const { apply, options, positionals } = helperArgs(argv);
  const name = positionals[0] ?? '';
  const head = /^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(name) ? spec.head(options, name) : 'a name is one word of letters, digits, ".", "_" and "-"';
  if (typeof head === 'string') {
    console.error(`${head}\nusage: new <name> ${spec.usage} [--apply]`);
    process.exit(2);
  }
  const folder = (new Project(root).coll(spec.key) ?? spec.folder).replace(/^\/+|\/+$/g, ''), path = `${folder}/${name}.md`;
  const lines = Object.entries(head).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  applyEdits(root, existsSync(join(root, path)) ? [] : [{ path, what: spec.what, text: `---\n${lines.join('\n')}\n---\n\n${spec.body.trim()}\n` }], apply);
}
