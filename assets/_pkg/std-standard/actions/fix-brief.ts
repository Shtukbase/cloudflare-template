/*
---
name: fix-brief
title: "Lay a standard's brief, or add the sections it lacks, each with a fill: marker (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-brief [--apply]`: repairs STD-R02 in a standard's folder (the working folder). It lays the brief at
// `pages/<standard.page>.md` when there is none, or adds each of the six sections it lacks at its place in the order,
// with a `fill:` marker; sections out of order and a wrong `type` are left for a person. Without --apply it prints
// what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, splitPage, subjectOf, withSections, type Edit } from '../lib/kit.ts';
import { briefPage, kitOptions, SIX } from '../lib/scaffold.ts';

if (import.meta.main) {
  const { apply } = helperArgs(process.argv.slice(2));
  const subject = subjectOf(process.cwd());
  const page = subject.header.standard?.page;
  const edits: Edit[] = [];
  if (typeof page === 'string' && /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9-]+)*\/conventions\/[a-z0-9][a-z0-9-]*$/.test(page)) {
    const rel = `pages/${page}.md`;
    const o = kitOptions(subject.id, { name: page.replace(/^.*\//, ''), family: page.replace(/\/conventions\/.*$/, '') });
    const text = readText(join(subject.dir, rel));
    if (text === undefined) edits.push({ path: rel, text: briefPage(o), what: 'lay the brief with the six sections' });
    else if (splitPage(text)) {
      const hints = briefPage(o);
      const hint = (s: string) => new RegExp(`^## ${s}\\n\\n(.+)$`, 'm').exec(hints)?.[1] ?? 'fill: what belongs in this section.';
      const next = withSections(text, SIX, SIX, hint);
      if (next !== text) edits.push({ path: rel, text: next, what: 'add the sections the brief lacks' });
    }
  }
  applyEdits(subject.dir, edits, apply);
}
