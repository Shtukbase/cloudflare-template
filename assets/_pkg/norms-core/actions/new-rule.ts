/*
---
name: new-rule
title: "Lay one rule page of a package from flags or JSON, with fill: markers for what is not given (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new-rule --id PREFIX-R01 [--package <id>] [--title T] [--requirement R] [--level MUST|SHOULD|MAY] [--status S]
// [--enforcer <path in the package>] [--kind gate|sensor|hook|automation|judge|instruction] [--mode observe|warn|enforce]
// [--because B] [--rail R] [--sphere S] [--body B] [--apply]`, or the same as `--json '{...}'`, `--params file.json` or
// the automation input SHTUK_INPUT. Run in a package's folder: lays pages/norms/rules/<package>/<id>.md (the package id
// from package.md unless --package). It never overwrites a page; without --apply it prints what it would create; a
// second run prints nothing.
import { join } from 'node:path';
import { lay, NORM_ID, readText, splitPage } from '../../std-standard/lib/kit.ts';
import { parseParams } from '../../generators/src/core.ts';
import { rulePageText } from '../lib/rule-page.ts';

/** The path and text of a new rule page, or an error message. */
export function newRule(params: Record<string, unknown>, cwd: string): { path: string; text: string } | string {
  const s = (k: string) => (params[k] === undefined || params[k] === true ? undefined : String(params[k]));
  const id = s('id');
  if (!id || !NORM_ID.test(id)) return 'new-rule: --id is a rule id such as ABC-R01';
  let pkg = s('package');
  if (!pkg) {
    try {
      pkg = String(splitPage(readText(join(cwd, 'package.md')) ?? '')?.header.id ?? '');
    } catch {
      pkg = '';
    }
  }
  if (!pkg || !/^[a-z0-9][a-z0-9-]*$/.test(pkg)) return 'new-rule: run it in a package folder, or give --package <id>';
  const text = rulePageText({
    id, pkg, title: s('title'), requirement: s('requirement'), level: s('level'), status: s('status'), enforcer: s('enforcer'),
    kind: s('kind'), mode: s('mode'), because: s('because'), rail: s('rail'), sphere: s('sphere'), body: s('body'),
  });
  return { path: `pages/norms/rules/${pkg}/${id}.md`, text };
}

if (import.meta.main) {
  const cwd = process.cwd();
  const { params, mode } = parseParams(process.argv.slice(2), process.env, cwd);
  const page = newRule(params, cwd);
  if (typeof page === 'string') {
    console.error(page);
    process.exit(2);
  }
  lay(cwd, new Map([[page.path, page.text]]), mode === 'apply', `replace the fill: markers in ${page.path}, then run bun ../norms-core/actions/doctor.ts .`);
}
