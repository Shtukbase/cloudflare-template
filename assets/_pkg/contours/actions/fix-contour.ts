/*
---
name: fix-contour
title: "Lay the phase pages a contour names but lacks, name the phase pages it lacks, add its title and stageField (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-contour [--apply] [contour-page]...`: repairs CNT-R02 and CNT-R04 in a follower's folder (the working folder),
// for every contour page under pages/ (or only those named): a phase the contour names without a page gets a phase
// page with fill: markers; a phase page in its folder that the contour does not name is added at the end of `phases`;
// an absent `title` becomes a fill: marker, an absent `stageField` the phase field of its collection that names this
// contour (else `status`). Exits, entries and collections are left for a person. Without --apply it prints what it
// would change; a second run changes nothing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, setHeaderLine, type Edit } from '../../std-standard/lib/kit.ts';
import { headOf, norm, phases } from '../checks/contourlib.ts';
import { contoursOf } from '../standard/check.ts';
import { phaseText } from '../lib/contour-page.ts';

const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => norm(x)) : v ? [norm(v)] : []);

/** The phase field of the collection that names the contour `cp`, if any. */
function stageFieldOf(pages: string, collection: unknown, cp: string): string | undefined {
  if (typeof collection !== 'string' || !collection.trim()) return undefined;
  const props = headOf(pages, `${norm(collection)}.md`).properties;
  if (!props || typeof props !== 'object') return undefined;
  return Object.entries(props as Record<string, any>).find(([, f]) => f && f.kind === 'phase' && norm(f.contour) === cp)?.[0];
}

/** Adds items at the end of the block or flow list `key` of a page's header. */
export function appendToList(text: string, key: string, items: readonly string[]): string {
  if (!items.length) return text;
  const flow = new RegExp(`^${key}:\\s*\\[(.*)\\]\\s*$`, 'm').exec(text);
  if (flow) return text.replace(flow[0], `${key}: [${[flow[1].trim(), ...items].filter(Boolean).join(', ')}]`);
  const block = new RegExp(`^${key}:[ \\t]*\\r?\\n((?:[ \\t]+-.*\\r?\\n)*)`, 'm').exec(text);
  if (block) return text.replace(block[0], `${block[0]}${items.map((i) => `  - ${i}\n`).join('')}`);
  return setHeaderLine(text, key, `[${items.join(', ')}]`);
}

export function fixContour(dir: string, cp: string): Edit[] {
  const pages = join(dir, 'pages');
  const rel = `pages${cp}.md`;
  const text = readText(join(dir, rel)) ?? '';
  const h = headOf(pages, `${cp}.md`);
  const edits: Edit[] = [];
  let next = text;
  const what: string[] = [];
  if (h.title === undefined || h.title === null || h.title === '') {
    next = setHeaderLine(next, 'title', JSON.stringify('fill: the name of the life cycle a person sees'), 'type');
    what.push('title');
  }
  if (h.stageField === undefined || h.stageField === null || h.stageField === '') {
    next = setHeaderLine(next, 'stageField', stageFieldOf(pages, h.collection, cp) ?? 'status', 'title');
    what.push('stageField');
  }
  const listed = listOf(h.phases);
  const have = phases(pages, cp) ?? new Map();
  const unlisted = [...have.keys()].map((n) => `${cp}/${n}`).filter((p) => listed.length && !listed.includes(p));
  if (unlisted.length) {
    next = appendToList(next, 'phases', unlisted);
    what.push(`phases ${unlisted.map((p) => p.split('/').pop()).join(', ')}`);
  }
  if (next !== text) edits.push({ path: rel, text: next, what: `add ${what.join(', ')}` });
  for (const ph of listed) {
    if (!ph.startsWith(`${cp}/`)) continue; // a phase of another folder is for a person
    const name = ph.slice(cp.length + 1);
    if (name.includes('/') || existsSync(join(pages, `${ph}.md`))) continue;
    edits.push({ path: `pages${ph}.md`, text: phaseText(cp, { name }), what: 'lay the phase page the contour names' });
  }
  return edits;
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const edits = contoursOf(cwd).filter((cp) => !only.size || only.has(`pages${cp}.md`)).flatMap((cp) => fixContour(cwd, cp));
  applyEdits(cwd, edits, apply);
}
