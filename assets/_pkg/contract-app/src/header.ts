import type { PageHeader } from './index.ts';

const COMMENT = /^\uFEFF?\s*(?:<!doctype[^>]*>\s*)?<!--\s*---\r?\n([\s\S]*?)\r?\n---\s*-->/i;

/** The header of a page: the YAML block in its first comment, before or after the doctype. Throws when there is none to read. */
export function headerOf(html: string): Partial<PageHeader> {
  const block = COMMENT.exec(html)?.[1];
  if (block === undefined) throw new Error('the page does not begin with a YAML header in a comment');
  const header = Bun.YAML.parse(block);
  if (!header || typeof header !== 'object' || Array.isArray(header)) throw new Error('the header is not a map of fields');
  return header as Partial<PageHeader>;
}

/** The last word of the actions that only look. Any other action changes something. */
const LOOKS = new Set(['read', 'list', 'search', 'info', 'tools', 'tree', 'get', 'hello']);

/** Whether an action of the host changes something. A name nobody knows counts as a change. */
export const writes = (action: string) => !LOOKS.has(action.split('.').at(-1)!);
