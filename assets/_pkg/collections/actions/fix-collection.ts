/*
---
name: fix-collection
title: "Add the keys a collection page lacks (title, itemType, items, properties) and a table view (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-collection [--apply] [page]...`: repairs SCH-R04 and SCH-R05 in a follower's folder (the working folder): each
// collection page under pages/ (or only the pages named) gets what it lacks: `title` as a fill: marker, `itemType` from
// the page name, `items` as the folder of the page's own address, `properties: {}`, and a saved table view with every
// field. A key that is there but wrong is left for a person. Without --apply it prints what it would change; a second
// run changes nothing.
import { join } from 'node:path';
import { appendHeader, applyEdits, helperArgs, readText, setHeaderLine, splitPage, type Edit } from '../../std-standard/lib/kit.ts';
import { flow, pascal, yaml } from '../../generators/src/core.ts';
import { collectionPages } from '../standard/check.ts';

const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim());

/** The default view of a collection (the shape generators/collection-from-schema writes): a table of every field. */
export function tableView(title: string, fields: readonly string[]): Record<string, unknown> {
  return {
    id: 'all', name: `All ${title.toLowerCase()}`, layout: 'table',
    sorting: [{ propertyId: 'title', direction: 'ascending' }],
    properties: fields.map((name) => ({ name, visible: true })),
  };
}

/** The text of a collection page with what it lacks added; the same text when it lacks nothing. */
export function fixCollection(address: string, text: string): { text: string; added: string[] } {
  let header: Record<string, any>;
  try {
    header = splitPage(text)?.header ?? {};
  } catch {
    return { text, added: [] };
  }
  const added: string[] = [];
  let out = text;
  const name = address.split('/').pop() ?? 'item';
  if (blank(header.title)) {
    out = setHeaderLine(out, 'title', JSON.stringify('fill: the name of the collection a person sees'), 'type');
    added.push('title');
  }
  if (blank(header.itemType)) {
    out = setHeaderLine(out, 'itemType', pascal(name.replace(/s$/, '')), 'title');
    added.push('itemType');
  }
  if (header.items === undefined) {
    out = setHeaderLine(out, 'items', flow({ mode: 'path', path: address, recursive: false }), 'itemType');
    added.push('items');
  }
  if (header.properties === undefined) {
    out = setHeaderLine(out, 'properties', '{}');
    added.push('properties');
  }
  if (header.views === undefined || (Array.isArray(header.views) && !header.views.length)) {
    const fields = header.properties && typeof header.properties === 'object' && !Array.isArray(header.properties) ? Object.keys(header.properties) : [];
    const title = blank(header.title) ? name : String(header.title);
    if (Array.isArray(header.views)) out = out.replace(/^views:\s*\[\s*\]\s*\r?\n/m, '');
    out = appendHeader(out, yaml({ views: [tableView(title, fields)] }).trimEnd());
    added.push('views');
  }
  return { text: out, added };
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const edits: Edit[] = [];
  for (const { rel, address, header } of collectionPages(cwd)) {
    if (!header || (only.size && !only.has(rel))) continue;
    const text = readText(join(cwd, rel)) ?? '';
    const fixed = fixCollection(address, text);
    if (fixed.text !== text) edits.push({ path: rel, text: fixed.text, what: `add ${fixed.added.join(', ')}` });
  }
  applyEdits(cwd, edits, apply);
}
