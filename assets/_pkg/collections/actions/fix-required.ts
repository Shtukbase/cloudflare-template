/*
---
name: fix-required
title: "Write a fill: marker for every required field a record lacks, and its title (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-required [--apply] [record]...`: repairs SCH-R03 in a follower's folder (the working folder): it reads pages/ as
// a project, runs the required-fields rule of the collections (checks/s03_required.ts) and adds each field a record
// lacks to its header as `<field>: "fill: ..."`, for an agent to fill. A field that is there but empty is left alone
// (the line is the author's). Without --apply it prints what it would change; a second run changes nothing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, setHeaderLine, splitPage, type Edit } from '../../std-standard/lib/kit.ts';
import { Project, runRule, type Rule } from '../checks/lib/speclib.ts';
import * as s03 from '../checks/s03_required.ts';

/** The required fields each record lacks, by its file under the follower: `pages/<record>.md`. */
export function lacking(dir: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (!existsSync(join(dir, 'pages'))) return out;
  const res = runRule(s03 as Rule, new Project(join(dir, 'pages')));
  for (const h of res.holes) {
    if (!h.field || (h.code !== 'missing' && h.code !== 'missing-when')) continue;
    const file = `pages/${h.record.replace(/^\/+/, '').replace(/\.md$/, '')}.md`;
    const fields = out.get(file) ?? [];
    if (!fields.includes(h.field)) fields.push(h.field);
    out.set(file, fields);
  }
  return out;
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const edits: Edit[] = [];
  for (const [file, fields] of [...lacking(cwd)].sort(([a], [b]) => a.localeCompare(b))) {
    if (only.size && !only.has(file)) continue;
    const text = readText(join(cwd, file)) ?? '';
    let header: Record<string, any> = {};
    try {
      header = splitPage(text)?.header ?? {};
    } catch {
      continue; // a header that does not parse is for a person
    }
    const absent = fields.filter((f) => !(f in header));
    if (!absent.length) continue;
    let next = text;
    for (const f of absent) next = setHeaderLine(next, f, JSON.stringify(`fill: ${f === 'title' ? 'the title of the record' : `the ${f} of the record`}`));
    edits.push({ path: file, text: next, what: `add ${absent.join(', ')}` });
  }
  applyEdits(cwd, edits, apply);
}
