// The check of collections as a standard (package format 1, checks.md section 2), built on std-standard's kit. A
// follower is a package that lays collections: collection pages (`type: Collection`) and, often, sample records under
// pages/. Its pages/ folder is read as a small project: the form of every collection page (SCH-R04, SCH-R05) and, with
// the same rules the project checks run (checks/s01..s03), the records the package lays (SCH-R01 to SCH-R03).
// By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, readText, splitPage, walk, type Context, type Norm, type Standard, type Subject } from '../../std-standard/lib/kit.ts';
import { Project, runRule, type Rule } from '../checks/lib/speclib.ts';
import * as s01 from '../checks/s01_relations.ts';
import * as s02 from '../checks/s02_values.ts';
import * as s03 from '../checks/s03_required.ts';

const ID = 'collections';
/** The kinds of fields (pages/base/fields.md): those of a collection file, and with their own names those of contract-field-kinds. */
export const KINDS = [
  'text', 'select', 'multi_select', 'status', 'relation', 'phase', 'date', 'number', 'checkbox', 'rollup', 'url', 'files',
  'money', 'time', 'moment', 'duration', 'period', 'person', 'email', 'phone', 'address', 'place', 'formula',
] as const;

export const norms: Record<string, Norm> = {
  'SCH-R01': {
    band: 'missing', title: 'A relation field points to an existing record of the right collection',
    expects: 'every relation value of a record the package lays is the path of a record of the collection the field names, when the package lays that collection',
    because: 'A broken relation shows as an empty link in a project and breaks rollups.',
    rail: 'Point a relation at a record that exists, or remove it.',
  },
  'SCH-R02': {
    band: 'missing', title: 'Select, date, number and checkbox values are valid',
    expects: 'every select value of a record the package lays is one of its options, every date YYYY-MM-DD, every number a number, every checkbox true or false',
    because: 'A value outside the schema falls out of every view and filter that groups by it.',
    rail: 'Write values the field allows.',
  },
  'SCH-R03': {
    band: 'missing', fix: `${ID}/fix-required`, title: 'Required fields are filled',
    expects: 'every record the package lays has a title and every field its collection marks required (or requiredWhen the condition holds)',
    because: 'A record without its required fields is invisible to the views and the automations that need them.',
    rail: 'Fill the required fields; fix-required writes fill: markers for them.',
  },
  'SCH-R04': {
    band: 'missing', fix: `${ID}/fix-collection`, title: 'A collection page has the form of a collection file',
    expects: 'every collection page (type: Collection) has title, itemType, items (with a path when its mode is path), and properties, each property a map with a kind from pages/base/fields.md',
    because: 'The node reads a collection by these keys; without them its records have no schema and no place.',
    rail: 'Lay collection pages with generators/collection-from-schema or collections/new; fix-collection adds the keys a page lacks.',
  },
  'SCH-R05': {
    band: 'fallbacks', fix: `${ID}/fix-collection`, title: 'A collection page holds its saved views',
    expects: 'every collection page has views: with at least one view (id, name, layout)',
    because: 'The saved views live in the collection file; a collection without one opens as a bare list in every front.',
    rail: 'Keep at least a table view in views:; fix-collection adds one with every field.',
  },
};

export type CollectionPage = { rel: string; address: string; header: Record<string, any> | undefined };

/** The collection pages a follower lays: pages/<a>.md and pages/<a>/<b>.md with `type: Collection`. */
export function collectionPages(dir: string): CollectionPage[] {
  const out: CollectionPage[] = [];
  for (const rel of walk(join(dir, 'pages'))) {
    if (!/^[^/]+(\/[^/]+)?\.md$/.test(rel)) continue;
    const text = readText(join(dir, 'pages', rel)) ?? '';
    if (!/^---\r?\n[\s\S]*?^type:\s*["']?Collection["']?\s*$/m.test(text.split(/\r?\n---/)[0] ?? '')) continue;
    let header: Record<string, any> | undefined;
    try {
      header = splitPage(text)?.header;
    } catch {
      header = undefined;
    }
    out.push({ rel: `pages/${rel}`, address: `/${rel.slice(0, -3)}`, header });
  }
  return out;
}

const isMap = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim());

/** The record behind a hole of the project rules, as a file of the follower. */
const recordFile = (record: string) => `pages/${record.replace(/^\/+/, '').replace(/\.md$/, '')}.md`;
/** Whether a record's header has the key at all (an empty value is the author's line: no fix writes over it). */
function hasKey(dir: string, file: string, key: string): boolean {
  try {
    return key in (splitPage(readText(join(dir, file)) ?? '')?.header ?? {});
  } catch {
    return true;
  }
}
const RULES: [string, Rule][] = [['SCH-R01', s01 as Rule], ['SCH-R02', s02 as Rule], ['SCH-R03', s03 as Rule]];

function judgeCollections(subject: Subject, ctx: Context): void {
  for (const { rel, header } of collectionPages(subject.dir)) {
    if (!header) {
      ctx.find('SCH-R04', rel, 'the header does not parse', { fix: null });
      continue;
    }
    for (const key of ['title', 'itemType']) if (blank(header[key])) ctx.find('SCH-R04', rel, `no ${key}`, { key });
    const items = header.items;
    if (items === undefined) ctx.find('SCH-R04', rel, 'no items', { key: 'items' });
    else if (!isMap(items) || ((items.mode ?? 'path') === 'path' && blank(items.path))) ctx.find('SCH-R04', rel, 'items has no path', { key: 'items', fix: null });
    const props = header.properties;
    if (props === undefined) ctx.find('SCH-R04', rel, 'no properties', { key: 'properties' });
    else if (!isMap(props)) ctx.find('SCH-R04', rel, 'properties is not a map of fields', { key: 'properties', fix: null });
    else {
      for (const [name, spec] of Object.entries(props)) {
        if (!isMap(spec)) ctx.find('SCH-R04', rel, `the field ${name} is not a map`, { key: 'properties', fix: null });
        else if (!KINDS.includes(spec.kind)) ctx.find('SCH-R04', rel, `the field ${name} has kind "${spec.kind ?? ''}", not one of ${KINDS.join(', ')}`, { key: 'properties', fix: null });
      }
    }
    const views = header.views;
    if (!Array.isArray(views) || !views.length) ctx.find('SCH-R05', rel, 'no saved views', { key: 'views' });
    else if (views.some((v) => !isMap(v) || blank(v.id) || blank(v.name) || blank(v.layout))) ctx.find('SCH-R05', rel, 'a view lacks id, name or layout', { key: 'views', fix: null });
  }

  if (!existsSync(join(subject.dir, 'pages'))) return;
  const project = new Project(join(subject.dir, 'pages'));
  for (const [norm, rule] of RULES) {
    const res = runRule(rule, project);
    if (res.error) ctx.find(norm, 'pages', res.error, { fix: null });
    for (const h of res.holes) {
      const fixable = norm === 'SCH-R03' && (h.code === 'missing' || h.code === 'missing-when') && !!h.field && !hasKey(subject.dir, recordFile(h.record), h.field);
      ctx.find(norm, recordFile(h.record), `${h.missing} (${h.fix})`, { ...(h.field ? { key: h.field } : {}), ...(fixable ? {} : { fix: null }) });
    }
  }
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeCollections };

if (import.meta.main) process.exitCode = await checkMain(standard);
