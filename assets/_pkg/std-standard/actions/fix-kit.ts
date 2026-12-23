/*
---
name: fix-kit
title: "Lay the pieces of the kit a standard lacks: rule pages of its norms, scaffold, doctor, hook, test, judge rule (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-kit [--apply]`: repairs STD-R03 and STD-R08 to STD-R12 in a standard's folder (the working folder). It lays a
// rule page for every norm the check or the suite declares and lacks one, and, when missing, `actions/new.ts`
// (scaffold), `actions/doctor.ts`, `hooks/pre-commit.ts` with its `hooks:` entry, `test/check.test.ts` and a judge
// rule with its judge page. It never overwrites a file; what it cannot know is a `fill:` marker. The doctor, the hook
// and the scaffold call the check's `standard` export, so they are laid only for a check built on the kit. Without
// --apply it prints what it would change; a second run changes nothing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { actionsOf, appendHeader, helperArgs, NORM_ID, readText, rulePage, splitPage, subjectOf, walk, applyEdits, type Edit } from '../lib/kit.ts';
import { doctorFile, hookFile, judgeNorm, judgePage, kitOptions, newFile } from '../lib/scaffold.ts';
import { declared } from '../standard/check.ts';

export async function kitEdits(dir: string): Promise<Edit[]> {
  const subject = subjectOf(dir);
  const block = subject.header.standard ?? {};
  const name = typeof block.name === 'string' ? block.name : subject.id.replace(/^(std|contract)-/, '');
  const decl = await declared(subject);
  const first = Object.keys(decl?.norms ?? {}).find((n) => NORM_ID.test(n));
  const o = kitOptions(subject.id, { name, ...(first ? { prefix: first.replace(/-[A-Z]\d+$/, '') } : {}) });
  const rules = `pages/norms/rules/${subject.id}`;
  const has = (rel: string) => existsSync(join(dir, rel));
  const edits: Edit[] = [];
  const lay = (path: string, text: string, what: string) => { if (!has(path)) edits.push({ path, text, what }); };

  for (const [id, norm] of Object.entries(decl?.norms ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!NORM_ID.test(id)) continue;
    const full = { ...norm, expects: norm.expects || `fill: the sentence of ${id}` };
    lay(`${rules}/${id}.md`, rulePage(subject.id, id, full, { enforcer: decl!.from }), `lay the rule page of ${id}`);
  }

  const kitCheck = typeof block.check === 'string' && /export const standard\b/.test(readText(join(dir, block.check)) ?? '');
  const actions = actionsOf(dir, subject.header);
  if (kitCheck) {
    let required: string[] = [];
    try { required = JSON.parse(readText(join(dir, String(block.fields))) ?? '{}').required ?? []; } catch { required = []; }
    if (!actions.some((a) => a.helper === 'scaffold')) lay('actions/new.ts', newFile(o, required), 'lay the scaffold of a follower');
    if (!actions.some((a) => a.helper === 'doctor')) lay('actions/doctor.ts', doctorFile(o), 'lay the doctor');
    const hooks: any[] = Array.isArray(subject.header.hooks) ? subject.header.hooks : [];
    if (!hooks.some((h) => h?.event === 'pre-commit' && typeof h.run === 'string' && has(h.run))) {
      lay('hooks/pre-commit.ts', hookFile(o), 'lay the pre-commit hook');
      if (subject.header.hooks === undefined) {
        const text = readText(join(dir, 'package.md')) ?? '';
        edits.push({ path: 'package.md', text: appendHeader(text, `hooks:\n  - {name: ${o.name}-check, event: pre-commit, run: hooks/pre-commit.ts, timeout: 20}\n`), what: 'wire the hook in hooks:' });
      }
    }
  }

  const target = [block.check, block.suite].filter((x): x is string => typeof x === 'string');
  const tested = walk(dir, 'test').some((f) => /\.test\./.test(f) && target.some((t) => (readText(join(dir, f)) ?? '').includes(t.replace(/^.*\//, '').replace(/\.[^.]+$/, ''))));
  if (!tested && target.length) {
    const from = target[0].replace(/\.[cm]?[jt]s$/, '.ts');
    lay('test/check.test.ts', `// Laid by std-standard (fix-kit): the proof of ${target[0]}. Red until written.
import { expect, test } from 'bun:test';
import { fillMarkers } from '../../std-standard/lib/kit.ts';
import { join } from 'node:path';
${block.check ? `import { standard } from '../${from}';\n` : ''}
test('the check holds a follower that keeps every norm and one that breaks each', () => {
  // ${'fill'}: lay one follower that keeps every norm and one that breaks each, and judge them with judgeFolder.
  expect(fillMarkers(join(import.meta.dir, '..'), ['test/check.test.ts'])).toEqual([]);${block.check ? '\n  expect(Object.keys(standard.norms).length).toBeGreaterThan(0);' : ''}
});
`, 'lay the test of the check');
  }

  const judged = walk(dir, rules).some((f) => splitPage(readText(join(dir, f)) ?? '')?.header.enforcerKind === 'judge');
  if (!judged) {
    lay(`judges/${o.name}.md`, judgePage(o, `${o.prefix}-J01`), 'lay the judge page');
    lay(`${rules}/${o.prefix}-J01.md`, rulePage(subject.id, `${o.prefix}-J01`, judgeNorm(o), { enforcer: `judges/${o.name}.md`, kind: 'judge' }), 'lay the judge rule');
  }
  return edits;
}

if (import.meta.main) {
  const { apply } = helperArgs(process.argv.slice(2));
  applyEdits(process.cwd(), await kitEdits(process.cwd()), apply);
}
