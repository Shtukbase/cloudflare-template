/*
---
name: fix-cases
title: "Add the cases a contract's suite must have: a refused request, an unknown version (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-cases [--apply]`: repairs CT-R03 in a contract's folder (the working folder). It appends to the suite a case
// for a refused request and, when src/index.ts exports a wire version, one for an unknown version. Each case is red
// until written: its run throws, and a `fill:` comment says what to write; its norm is the next free ruleId of the
// suite's prefix, and `bun ../std-standard/actions/fix-kit.ts --apply` then lays its rule page. Without --apply it
// prints what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, judgeFolder, readText, subjectOf } from '../../std-standard/lib/kit.ts';
import { casesOf, standard } from '../standard/check.ts';

export async function caseEdits(dir: string) {
  const subject = subjectOf(dir);
  const suite = subject.header.standard?.suite;
  if (typeof suite !== 'string') return [];
  const result = await judgeFolder(standard, dir);
  const wanted = result.findings.filter((f) => f.norm === 'CT-R03').map((f) => f.key!);
  if (!wanted.length) return [];
  const { cases = [] } = await casesOf(dir, suite);
  const norms = cases.map((c) => String(c?.norm ?? '')).filter((n) => /-R\d+$/.test(n));
  const prefix = norms[0]?.replace(/-R\d+$/, '') ?? (subject.header.standard?.name ?? 'CT').replace(/[^a-z0-9]/g, '').slice(0, 5).toUpperCase();
  let next = Math.max(0, ...norms.map((n) => Number(n.replace(/^.*-R/, '')))) + 1;
  const name = subject.header.standard?.name ?? subject.id;
  const blocks = wanted.map((key) => {
    const norm = `${prefix}-R${String(next++).padStart(2, '0')}`;
    const [id, what] = key === 'refused' ? [`${name}.refused`, 'the request the contract refuses, and how a follower refuses it']
      : [`${name}.unknown-version`, 'a request with a wire version the contract does not know, and the refusal it gets'];
    return `
cases.push({
  id: '${id}',
  norm: '${norm}',
  expects: '${key === 'refused' ? 'a request the contract does not allow is refused' : 'a request with an unknown wire version is refused'}',
  run() {
    // ${'fill'}: ${what}.
    throw new Error('${id} is not written yet');
  },
});
`;
  });
  const text = readText(join(dir, suite)) ?? '';
  return [{ path: suite, text: `${text.replace(/\s*$/, '\n')}${blocks.join('')}`, what: `add the cases ${wanted.join(', ')}` }];
}

if (import.meta.main) {
  const { apply } = helperArgs(process.argv.slice(2));
  applyEdits(process.cwd(), await caseEdits(process.cwd()), apply);
}
