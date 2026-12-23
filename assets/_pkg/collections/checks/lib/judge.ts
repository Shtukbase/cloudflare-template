// The rules of a project's records as norms of a standard: the same `check` a package action runs, over a project whole
// or over what a package lays in its pages/, with each hole reported as a finding of std-standard's kit.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Band, Context, Subject } from '../../../std-standard/lib/kit.ts';
import { type Hole, Project, type Rule, runRule } from './speclib.ts';

export type RuleNorm = { norm: string; rule: Rule; band?: (hole: Hole) => Band | undefined };

/** Judges a follower by the rules. A norm with no record in its scope is skipped, not passed. */
export function judgeRules(subject: Subject, ctx: Context, rules: RuleNorm[]): void {
  const laid = existsSync(join(subject.dir, 'package.md'));
  const root = laid ? join(subject.dir, 'pages') : subject.dir;
  if (!existsSync(root)) return rules.forEach((r) => ctx.skip(r.norm));
  const project = new Project(root);
  for (const { norm, rule, band } of rules) {
    const res = runRule(rule, project);
    if (res.error) ctx.find(norm, laid ? 'pages' : 'index.md', res.error, { key: 'schema', fix: null });
    else if (!res.scope.length && !res.holes.length) ctx.skip(norm);
    for (const hole of res.holes) {
      const path = hole.record.replace(/^\/+/, '').replace(/(\.md)?$/, '.md'), own = band?.(hole);
      ctx.find(norm, laid ? `pages/${path}` : path, `${hole.missing} (${hole.fix})`, { key: hole.field ?? hole.code, ...(own ? { band: own } : {}) });
    }
  }
}
