/*
---
name: fix-rule
title: "Add the keys a rule page lacks (type, ruleId, level, enforcer, review date ...), with fill: markers (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-rule [--apply] [page]...`: repairs NS-R01, NS-R05, NS-R07 and NS-R08 in a follower's folder (the working
// folder): every page under pages/norms/rules/ (or only the pages named) gets the keys of a rule page it lacks:
// type: Rule and ruleId (from the file name) as they are, the rest as fill: markers for an agent; a fast norm gets a
// reviewBy marker; a rule with no enforcer gets a plannedEnforcer marker. A value that is there but wrong is left for a
// person. Without --apply it prints what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, setHeaderLine, splitPage, type Edit } from '../../std-standard/lib/kit.ts';
import { normPages } from '../standard/check.ts';
import { idOfFile, RULE_KEYS, yamlValue } from '../lib/rule-page.ts';

const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);

/** The text of one norm page with the keys it lacks added; the same text when it lacks none. */
export function fixRule(rel: string, text: string): { text: string; added: string[] } {
  const isRule = rel.startsWith('pages/norms/rules/');
  let header: Record<string, any> = {};
  try {
    header = splitPage(text)?.header ?? {};
  } catch {
    return { text, added: [] }; // a header that does not parse is for a person
  }
  if (isRule && header.type !== undefined && header.type !== 'Rule') return { text, added: [] }; // another kind of page
  const added: string[] = [];
  let out = text;
  const put = (key: string, value: string, after?: string) => {
    out = setHeaderLine(out, key, value, after);
    added.push(key);
  };
  if (isRule) {
    let prev: string | undefined;
    for (const { key, fill } of RULE_KEYS) {
      if (!blank(header[key])) {
        prev = key;
        continue;
      }
      if (key === 'type') {
        out = splitPage(out) ? out.replace(/^(﻿?---\r?\n)/, '$1type: Rule\n') : setHeaderLine(out, 'type', 'Rule');
        added.push('type');
      } else if (key === 'ruleId') {
        const id = idOfFile(rel);
        if (id) put('ruleId', id, prev);
      } else put(key, yamlValue(fill), prev);
      prev = key;
    }
    if (blank(header.enforcers) && blank(header.plannedEnforcer)) {
      put('plannedEnforcer', yamlValue('fill: what will enforce the rule: a check, a hook, a sensor or a judge'), 'enforcerKind');
    }
  }
  const life = header.shelfLife;
  if (life && typeof life === 'object' && String(life.class ?? '').trim() === 'fast' && blank(header.reviewBy)) {
    put('reviewBy', yamlValue('fill: YYYY-MM-DD, the date to review the norm by'));
  }
  return { text: out, added };
}

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const only = new Set(positionals.map((p) => p.replace(/^\.\//, '')));
  const edits: Edit[] = [];
  for (const { rel } of normPages(cwd)) {
    if (only.size && !only.has(rel)) continue;
    const text = readText(join(cwd, rel)) ?? '';
    const fixed = fixRule(rel, text);
    if (fixed.text !== text) edits.push({ path: rel, text: fixed.text, what: `add ${fixed.added.join(', ')}` });
  }
  applyEdits(cwd, edits, apply);
}
