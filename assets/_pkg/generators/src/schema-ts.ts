// A JSON Schema, or the fields schema of a collection page (`properties:` of kinds), as TypeScript types.
// Pure: data in, text out. Keys keep the order of the source, so the same source gives the same text.
import { pascal } from './core.ts';

export type Schema = boolean | {
  $ref?: string; $defs?: Record<string, Schema>; definitions?: Record<string, Schema>;
  type?: string | string[]; enum?: unknown[]; const?: unknown; title?: string; description?: string;
  properties?: Record<string, Schema>; required?: string[]; additionalProperties?: Schema;
  patternProperties?: Record<string, Schema>; items?: Schema | Schema[]; prefixItems?: Schema[];
  oneOf?: Schema[]; anyOf?: Schema[]; allOf?: Schema[]; nullable?: boolean; format?: string;
  [key: string]: unknown;
};

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const prop = (k: string) => (IDENT.test(k) ? k : JSON.stringify(k));
const lit = (v: unknown) => (typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : JSON.stringify(v));
const doc = (text: unknown, pad: string) => (typeof text === 'string' && text.trim()
  ? `${pad}/** ${text.trim().replace(/\*\//g, '*\\/').replace(/\s*\n\s*/g, ' ')} */\n` : '');

/** The name a `$ref` to `#/$defs/<x>` or `#/definitions/<x>` (or `#/components/schemas/<x>`) gets. */
export const refName = (ref: string) => pascal(ref.split('/').pop() ?? ref);

/** A type expression for a schema, indented at `pad` for its nested objects. */
export function typeOf(s: Schema | undefined, pad = ''): string {
  if (s === undefined || s === true) return 'unknown';
  if (s === false) return 'never';
  if (s.$ref) return s.$ref.startsWith('#') ? refName(s.$ref) : 'unknown';
  let t: string;
  if (s.const !== undefined) t = lit(s.const);
  else if (Array.isArray(s.enum)) t = s.enum.map(lit).join(' | ') || 'never';
  else if (s.oneOf || s.anyOf) t = union((s.oneOf ?? s.anyOf ?? []).map((x) => typeOf(x, pad)));
  else if (s.allOf && !s.type && !s.properties) t = s.allOf.map((x) => paren(typeOf(x, pad))).join(' & ') || 'unknown';
  else if (Array.isArray(s.type)) t = union(s.type.map((ty) => typeOf({ ...s, type: ty }, pad)));
  else t = byType(s, pad);
  return s.nullable ? union([t, 'null']) : t;
}

const union = (ts: string[]) => [...new Set(ts)].join(' | ') || 'never';
const paren = (t: string) => (t.includes(' | ') && !/^\{[\s\S]*\}$/.test(t) ? `(${t})` : t);

function byType(s: Exclude<Schema, boolean>, pad: string): string {
  const ty = s.type ?? (s.properties || s.additionalProperties !== undefined ? 'object' : s.items ? 'array' : undefined);
  switch (ty) {
    case 'string': return 'string';
    case 'integer': case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'array': {
      if (s.prefixItems) return `[${s.prefixItems.map((x) => typeOf(x, pad)).join(', ')}]`;
      if (Array.isArray(s.items)) return `[${s.items.map((x) => typeOf(x, pad)).join(', ')}]`;
      return `${paren(typeOf(s.items, pad))}[]`;
    }
    case 'object': return objectOf(s, pad);
    default: return 'unknown';
  }
}

function objectOf(s: Exclude<Schema, boolean>, pad: string): string {
  const inner = `${pad}  `;
  const req = new Set(s.required ?? []);
  const lines: string[] = [];
  const props = s.properties ?? {};
  for (const [k, v] of Object.entries(props)) {
    lines.push(`${doc(typeof v === 'object' ? v.description : undefined, inner)}${inner}${prop(k)}${req.has(k) ? '' : '?'}: ${typeOf(v, inner)};`);
  }
  for (const k of s.required ?? []) if (!(k in props)) lines.push(`${inner}${prop(k)}: unknown;`);
  const extra = s.additionalProperties;
  const pattern = s.patternProperties ? Object.values(s.patternProperties) : [];
  if (extra !== undefined && extra !== false) {
    const t = union([typeOf(extra, inner), ...pattern.map((x) => typeOf(x, inner))]);
    lines.push(`${inner}[key: string]: ${lines.length && t !== 'unknown' ? 'unknown' : t};`);
  } else if (pattern.length) lines.push(`${inner}[key: string]: ${lines.length ? 'unknown' : union(pattern.map((x) => typeOf(x, inner)))};`);
  if (!lines.length) return extra === false ? 'Record<string, never>' : 'Record<string, unknown>';
  return `{\n${lines.join('\n')}\n${pad}}`;
}

/** The whole file: the root type under `name`, then every `$defs` / `definitions` entry as its own type. */
export function schemaToTs(schema: Schema, name: string): string {
  const out: string[] = [];
  const root = typeof schema === 'object' ? schema : {};
  out.push(`${doc(root.description ?? root.title, '')}export type ${name} = ${typeOf(stripDefs(schema))};`);
  const defs = typeof schema === 'object' ? { ...(schema.definitions ?? {}), ...(schema.$defs ?? {}) } : {};
  for (const [k, v] of Object.entries(defs)) {
    out.push(`${doc(typeof v === 'object' ? v.description ?? v.title : undefined, '')}export type ${refName(k)} = ${typeOf(v)};`);
  }
  return `${out.join('\n\n')}\n`;
}

const stripDefs = (s: Schema): Schema => {
  if (typeof s !== 'object') return s;
  const { $defs: _a, definitions: _b, ...rest } = s;
  return rest;
};

// ---- fields schema ------------------------------------------------------------------------------------------------

export type Field = { kind?: string; label?: string; options?: ({ name: string } | string)[]; multiple?: boolean; required?: boolean; collection?: string; [k: string]: unknown };

/** One field of a collection as a type: a select its option names, a relation a path, `multiple` a list. */
export function fieldType(f: Field): string {
  const names = (f.options ?? []).map((o) => (typeof o === 'string' ? o : o.name)).filter((n) => typeof n === 'string');
  let t: string;
  switch (f.kind) {
    case 'select': case 'phase': t = names.length ? names.map(lit).join(' | ') : 'string'; break;
    case 'number': case 'rollup': t = 'number'; break;
    case 'checkbox': t = 'boolean'; break;
    case 'files': t = 'string[]'; break;
    default: t = 'string'; // text, date (YYYY-MM-DD), relation (a record path), url
  }
  return f.multiple && f.kind !== 'files' ? `${paren(t)}[]` : t;
}

/** The record type of a collection page: `type` (its `itemType`), `title`, then each field, optional unless required. */
export function fieldsToTs(collection: Record<string, unknown>, name: string): string {
  const fields = (collection.properties ?? {}) as Record<string, Field>;
  const lines: string[] = [];
  if (typeof collection.itemType === 'string') lines.push(`  type: ${lit(collection.itemType)};`);
  if (!('title' in fields)) lines.push('  title: string;');
  for (const [k, f] of Object.entries(fields)) {
    if (!f || typeof f !== 'object') continue;
    const note = [f.label, f.kind === 'relation' && f.collection ? `a record of ${f.collection}` : '', f.kind === 'date' ? 'YYYY-MM-DD' : '', f.kind === 'rollup' ? 'computed' : '']
      .filter(Boolean).join('; ');
    lines.push(`${doc(note, '  ')}  ${prop(k)}${f.required ? '' : '?'}: ${fieldType(f)};`);
  }
  const head = doc(collection.description ?? collection.title, '');
  return `${head}export type ${name} = {\n${lines.join('\n')}\n};\n`;
}
