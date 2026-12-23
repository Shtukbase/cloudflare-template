// A JSON Schema of a record as a collection page: the fields schema (`properties:` of kinds, as
// apps/standard/packages/collections/pages/base/fields.md lists them) and the saved views of contract-collection-view:
// a table of every field, and a board grouped by a select or phase field. Pure: data in, header and body out.
import type { Schema } from './schema-ts.ts';

export type Field = { kind: string; label: string; options?: { name: string; label: string; color: string }[];
  multiple?: boolean; required?: boolean; collection?: string; contour?: string };
export type View = { id: string; name: string; layout: string; sorting?: { propertyId: string; direction: 'ascending' | 'descending' }[];
  grouping?: { by: string }; properties?: { name: string; visible: boolean }[] };

const COLORS = ['gray', 'blue', 'green', 'orange', 'purple', 'red', 'yellow', 'pink', 'brown'];
/** Keys a page has without the collection declaring them. */
const PAGE_KEYS = new Set(['type', 'title', 'icon', 'description']);

export const human = (key: string) => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

type Obj = Exclude<Schema, boolean>;

function deref(s: Schema | undefined, root: Obj): Obj | null {
  let cur = s;
  for (let i = 0; i < 8 && cur && typeof cur === 'object' && cur.$ref; i++) {
    const name = cur.$ref.split('/').pop() ?? '';
    cur = root.$defs?.[name] ?? root.definitions?.[name] ?? (root.components as { schemas?: Record<string, Schema> } | undefined)?.schemas?.[name];
  }
  return cur && typeof cur === 'object' ? cur : null;
}

/** The string values of an enum, a const list in oneOf/anyOf, or null. */
function choices(s: Obj, root: Obj): string[] | null {
  if (Array.isArray(s.enum) && s.enum.every((v) => typeof v === 'string')) return s.enum as string[];
  const alts = s.oneOf ?? s.anyOf;
  if (alts) {
    const vs = alts.map((a) => deref(a, root)?.const);
    if (vs.length && vs.every((v) => typeof v === 'string')) return vs as string[];
  }
  return null;
}

/** One schema property as a field, or null when it is not a field (an object, a nested list of objects). */
export function fieldOf(key: string, raw: Schema, root: Obj, required: boolean): Field | null {
  const s = deref(raw, root);
  if (!s) return null;
  const label = typeof s.title === 'string' && s.title.length <= 40 ? s.title : human(key);
  const base = { label, ...(required ? { required: true } : {}) };
  const xKind = typeof s['x-kind'] === 'string' ? (s['x-kind'] as string) : undefined;
  const opts = (names: string[]) => names.map((name, i) => ({ name, label: human(name), color: COLORS[i % COLORS.length] }));
  const list = choices(s, root);
  if (list) return { kind: xKind === 'phase' ? 'phase' : 'select', ...base, options: opts(list) };
  const ty = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
  if (xKind === 'relation' || typeof s['x-collection'] === 'string') {
    return { kind: 'relation', ...base, collection: String(s['x-collection'] ?? ''), ...(ty === 'array' ? { multiple: true } : {}) };
  }
  if (ty === 'array') {
    const item = deref(Array.isArray(s.items) ? s.items[0] : s.items, root);
    if (!item) return { kind: 'text', ...base, multiple: true };
    const inner = choices(item, root);
    if (inner) return { kind: 'select', ...base, options: opts(inner), multiple: true };
    const it = Array.isArray(item.type) ? item.type[0] : item.type;
    if (it === 'string' || it === undefined && !item.properties) return { kind: 'text', ...base, multiple: true };
    return null;
  }
  switch (xKind ?? ty) {
    case 'boolean': case 'checkbox': return { kind: 'checkbox', ...base };
    case 'integer': case 'number': return { kind: 'number', ...base };
    case 'date': return { kind: 'date', ...base };
    case 'url': return { kind: 'url', ...base };
    case 'string': {
      if (s.format === 'date' || s.format === 'date-time') return { kind: 'date', ...base };
      if (s.format === 'uri' || s.format === 'url') return { kind: 'url', ...base };
      return { kind: 'text', ...base };
    }
    case undefined: return s.properties ? null : { kind: 'text', ...base };
    default: return null;
  }
}

export type CollectionParams = { title: string; itemType: string; items: string; icon?: string; description?: string; boardBy?: string };

/** The header of the collection page, the fields it could not express, and the body written once. */
export function collectionOf(schema: Schema, p: CollectionParams): { frontMatter: Record<string, unknown>; skipped: string[]; body: string } {
  const root: Obj = typeof schema === 'object' ? schema : {};
  const req = new Set(root.required ?? []);
  const properties: Record<string, Field> = {};
  const skipped: string[] = [];
  for (const [k, v] of Object.entries(root.properties ?? {})) {
    if (PAGE_KEYS.has(k)) continue;
    const f = fieldOf(k, v, root, req.has(k));
    if (f) properties[k] = f; else skipped.push(k);
  }
  const names = Object.keys(properties);
  const views: View[] = [{
    id: 'all', name: `All ${p.title.toLowerCase()}`, layout: 'table',
    sorting: [{ propertyId: 'title', direction: 'ascending' }],
    properties: names.map((name) => ({ name, visible: true })),
  }];
  const by = p.boardBy === 'none' ? undefined
    : p.boardBy ?? names.find((n) => properties[n].kind === 'phase') ?? names.find((n) => properties[n].kind === 'select' && !properties[n].multiple);
  if (by) {
    if (!properties[by] || !['select', 'phase'].includes(properties[by].kind)) throw new Error(`--board-by ${by}: not a select or phase field of the schema`);
    views.push({
      id: `by-${by}`, name: `By ${properties[by].label.toLowerCase()}`, layout: 'board', grouping: { by },
      properties: names.filter((n) => n !== by).slice(0, 3).map((name) => ({ name, visible: true })),
    });
  }
  const description = p.description ?? (typeof root.description === 'string' ? root.description : undefined);
  const frontMatter: Record<string, unknown> = {
    type: 'Collection', title: p.title, ...(p.icon ? { icon: p.icon } : {}), ...(description ? { description } : {}),
    itemType: p.itemType, items: { mode: 'path', path: p.items, recursive: false }, writeTo: p.items, properties, views,
  };
  const body = `\nfill: what one ${p.itemType} is, who writes it and when, in two or three sentences.\n${skipped.length
    ? `\nNot fields (the schema holds them as nested data; they stay in the record's header): ${skipped.map((s) => `\`${s}\``).join(', ')}.\n` : ''}`;
  return { frontMatter, skipped, body };
}
