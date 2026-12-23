// The files of the kit, as text: what `new-standard` lays for a new standard and what `fix-kit` lays when a piece of
// the kit is missing from an existing one. Every text is a pure function of its options, so a second run lays the
// same bytes; a fact only a person or an agent can give is a `fill:` marker.
import { rulePage, type Norm } from './kit.ts';

export const SIX = ['What it covers', 'Gives', 'Expects', 'Free to choose', 'Make an alternative', 'Health'] as const;
/** A code comment that is a `fill:` marker; built so this file holds none itself. */
const FILL = `// ${'fill'}: `;

export type KitOptions = {
  id: string;            // std-foo
  name: string;          // foo
  family: string;        // the area of the brief: packages, data, ui, ...
  prefix: string;        // FOO
  /** The norms when they are known (fix-kit reads them from the check); the scaffold lays one example norm. */
  norms?: Record<string, Norm>;
  /** More entries of `follows` for the new standard (other standards it keeps). */
  follows?: string[];
};

/** `std-foo` -> name `foo`, prefix `FOO`. */
export function kitOptions(id: string, o: { name?: string; family?: string; prefix?: string; follows?: string[] } = {}): KitOptions {
  const name = o.name ?? id.replace(/^(std|contract)-/, '');
  const prefix = o.prefix ?? (name.replace(/[^a-z0-9]/g, '').slice(0, 5).toUpperCase() || 'STD');
  return { id, name, family: o.family ?? 'packages', prefix, ...(o.follows?.length ? { follows: o.follows } : {}) };
}

/** A word with its article: `an event`, `a unit`, `a store`. */
export const an = (word: string) => `${/^(?:[aeio]|u(?!ni|se|ti))/i.test(word) ? 'an' : 'a'} ${word}`;

export const titleOf = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');

export const ICON = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">
<rect x="10" y="12" width="76" height="72" rx="8" fill="${color}"/><rect x="16" y="26" width="64" height="52" rx="5" fill="#F4F2EE"/><rect x="22" y="34" width="36" height="7" rx="3.5" fill="#6B6862"/><rect x="22" y="48" width="44" height="7" rx="3.5" fill="#B4B2AC"/>
</svg>
`;

/** The example norm a new standard starts with: its followers carry the header key the standard claims. */
export function exampleNorms(o: KitOptions): Record<string, Norm> {
  return {
    [`${o.prefix}-R01`]: {
      band: 'missing', fix: `${o.id}/fix-${o.name}`,
      expects: `the header has the key ${o.name} with a value`,
      because: `fill: why ${an(o.name)} needs this key`,
      rail: `Write ${o.name}: in the header of the follower.`,
    },
  };
}

/** The brief: a Convention page with the six sections, each a `fill:` marker unless given. */
export function briefPage(o: KitOptions, given: Partial<Record<(typeof SIX)[number], string>> = {}): string {
  const hints: Record<(typeof SIX)[number], string> = {
    'What it covers': `fill: one paragraph: what kind of package ${an(o.name)} is, and who reads it.`,
    Gives: `fill: what a follower gives: header keys (standard/fields.schema.json), files, actions, pages.`,
    Expects: 'fill: what a follower may rely on, named exactly; everything else is not promised.',
    'Free to choose': 'fill: where a follower may differ.',
    'Make an alternative': `fill: the recipe: the header to copy (follows: [std-package@^1, ${o.id}@^1]), what to fill, the check to run (bun ../${o.id}/actions/doctor.ts), and what not to copy from the reference follower.`,
    Health: `fill: one row per norm of pages/norms/rules/${o.id}/: which finding means what.`,
  };
  return `---
type: Convention
title: "${titleOf(an(o.name))}"
icon: "🧩"
description: "fill: one sentence: what a package gives when it is ${an(o.name)}."
---

${SIX.map((s) => `## ${s}\n\n${given[s] ?? hints[s]}\n`).join('\n')}`;
}

/** The judge page of a standard: what a model or a reviewer judges that a script cannot see. */
export function judgePage(o: KitOptions, ruleId: string): string {
  return `# Judge: ${an(o.name)} keeps what no script can see

Norm ${ruleId}.

**Who judges.** A model action of the automation that moves the follower, or the reviewer of the change.

**When.** On a new follower, and on a change of its header or of the pages it lays.

**What the judge looks at.**

1. fill: the first thing a script cannot see, as one question with a yes or no answer.

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
`;
}

export function judgeNorm(o: KitOptions): Norm {
  return {
    band: 'fallbacks', title: `What ${an(o.name)} keeps that no script can see`,
    expects: `${an(o.name)} keeps what judges/${o.name}.md asks, as a judge reads it`,
    because: 'Some of what a standard asks is a matter of reading, not of matching: a script that pretends to judge it gives false findings.',
    rail: `Read judges/${o.name}.md before you finish ${an(o.name)}.`,
  };
}

/** The check of a new standard, built on the kit. */
export function checkFile(o: KitOptions): string {
  return `// The check of ${o.id} (package format 1, checks.md section 2), built on std-standard's kit: by the protocol it
// reads one request on stdin and prints one result; by hand, \`bun standard/check.ts <follower-folder>\` prints one
// line per finding. A finding that a script can repair names its fix.
import { join } from 'node:path';
import { checkMain, type Standard } from '../../std-standard/lib/kit.ts';

export const standard: Standard = {
  id: '${o.id}',
  dir: join(import.meta.dir, '..'),
  norms: ${JSON.stringify(exampleNorms(o), null, 2).replace(/\n/g, '\n  ')},
  judge(subject, ctx) {
    ${FILL}replace the example norm with the norms of ${o.id}, one ctx.find per break.
    const value = subject.header['${o.name}'];
    if (typeof value !== 'string' || !value.trim()) ctx.find('${o.prefix}-R01', 'package.md', 'the key ${o.name} is absent or empty', { key: '${o.name}' });
  },
};

if (import.meta.main) process.exitCode = await checkMain(standard);
`;
}

/** The fix of the example norm: adds the claimed key with a \`fill:\` marker. */
export function fixFile(o: KitOptions): string {
  return `/*
---
name: fix-${o.name}
title: "Add the key ${o.name} to a follower's header, with a fill: marker (dry run unless --apply)"
helper: fix
effect: write
---
*/
// \`fix-${o.name} [--apply]\`: repairs ${o.prefix}-R01 in the follower's folder (the working folder). Without --apply it
// prints what it would change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, setHeaderLine, splitPage } from '../../std-standard/lib/kit.ts';

const { apply } = helperArgs(process.argv.slice(2));
const text = readText(join(process.cwd(), 'package.md')) ?? '';
const page = splitPage(text);
const value = page?.header['${o.name}'];
const edits = page && (typeof value !== 'string' || !value.trim())
  ? [{ path: 'package.md', text: setHeaderLine(text, '${o.name}', '"fill: the ${o.name} of this package"'), what: 'add the key ${o.name}' }]
  : [];
applyEdits(process.cwd(), edits, apply);
`;
}

/** The scaffold of a follower: \`new <id> [--apply]\` in a packages folder; \`keys\` are the header keys a follower
 * must carry (the \`required\` of the fields schema), each laid with a \`fill:\` marker. */
export function newFile(o: KitOptions, keys: readonly string[] = [o.name]): string {
  return `/*
---
name: new
title: "Lay a new ${o.name}: a package that follows ${o.id}, with fill: markers (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// \`new <id> [--apply]\`: lays \`<id>/\` in the working folder (a packages root) as a follower of ${o.id}. It never
// overwrites a file; without --apply it prints what it would create; a second run prints nothing.
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';

const { apply, positionals } = helperArgs(process.argv.slice(2));
const id = positionals[0];
if (!id || !ID.test(id)) {
  console.error('usage: new <id> [--apply]; the id is lower-case letters, digits and -');
  process.exit(2);
}
const keys = ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, `"fill: the ${k} of this package"`])))};
const files = new Map([...followerFiles(id, ['${o.id}@^1'], keys)].map(([p, t]) => [\`\${id}/\${p}\`, t]));
lay(process.cwd(), files, apply, \`replace the fill: markers, then run bun ../${o.id}/actions/doctor.ts \${id}\`);
`;
}

export function doctorFile(o: KitOptions): string {
  return `/*
---
name: doctor
title: "Say what a follower of ${o.id} lacks, which fix repairs it, and what to run next (changes nothing)"
helper: doctor
effect: read
---
*/
// \`doctor [folder]... [--roots a,b]\`: for each follower (default: the working folder) the band, the fill: markers
// left, each finding with its fix, and the one command to run next.
import { doctorMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await doctorMain(standard);
`;
}

export function hookFile(o: KitOptions): string {
  return `// The pre-commit hook of ${o.id}: judges the followers the staged change touches and prints their findings; it
// refuses the commit only on an error at the standard's level. Wired by \`hooks:\` in package.md.
import { hookMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await hookMain(standard);
`;
}

/** The test of a new standard: the check on a follower that keeps every norm and one that breaks each, the fix,
 * and no fill: marker left in the files the scaffold laid. */
export function testFile(o: KitOptions, laid: readonly string[]): string {
  return `// Laid by std-standard. It proves the check on a follower that keeps every norm and one that breaks each, and the
// fix; it stays red while a fill: marker is left in the files the scaffold laid.
import { afterAll, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fillMarkers, judgeFolder, readText } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

const HERE = join(import.meta.dir, '..');
const scratch = mkdtempSync(join(tmpdir(), '${o.id}-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function follower(id: string, extra: string): string {
  const dir = join(scratch, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.md'), \`---\\ntype: Package\\nformat: 1\\nid: \${id}\\nversion: 0.1.0\\nfollows: [${o.id}@^1]\\n\${extra}---\\n\`);
  return dir;
}

test('a follower that keeps every norm is full', async () => {
  expect((await judgeFolder(standard, follower('keeps', '${o.name}: "a value"\\n'))).findings).toEqual([]);
});

test('a follower without the key breaks ${o.prefix}-R01, and the fix it names repairs it', async () => {
  const dir = follower('breaks', '');
  const [finding] = (await judgeFolder(standard, dir)).findings;
  expect(finding).toMatchObject({ norm: '${o.prefix}-R01', band: 'missing', fix: '${o.id}/fix-${o.name}' });
  const fix = (apply: boolean) => Bun.spawnSync(['bun', join(HERE, 'actions/fix-${o.name}.ts'), ...(apply ? ['--apply'] : [])], { cwd: dir, stdout: 'pipe' }).stdout.toString();
  expect(fix(false)).toContain('package.md: would: add the key ${o.name}');
  fix(true);
  expect(readText(join(dir, 'package.md'))).toContain('${o.name}: ');
  expect(fix(true)).toBe('');
});

test('no fill: marker is left in the files the scaffold laid', () => {
  expect(fillMarkers(HERE, ${JSON.stringify(laid)})).toEqual([]);
});
`;
}

/** What a scaffold already knows about its follower, so that it is not left as a marker. */
export type FollowerOptions = {
  title?: string;
  description?: string;
  /** The body of a section, by its heading; a section not given is a `fill:` marker. */
  sections?: Record<string, string>;
};

/** The sections of a new package, in order, each with what to write. Package format 1 asks for the seven of
 * std-package; `Why it exists` and `Sources` are the business sense and the research behind a package, asked of every
 * new one (`package-helpers/ready` refuses a package without them). */
export const FOLLOWER_SECTIONS: Record<string, string> = {
  'What it is': 'fill: one paragraph: what the package gives and to whom.',
  'Why it exists': 'fill: who needs it and for which job, what they do today without it, and the measure that shows it helps.',
  'File map': 'fill: the folders and files, one line each.',
  'Start here': 'fill: the files to read first and the command to try.',
  Conventions: 'fill: the names, formats and rules the package keeps.',
  Checks: 'fill: how to verify the package: its checks and tests, and how to run them.',
  Examples: 'fill: one short worked example of using the package.',
  Related: 'fill: the packages and pages this one works with.',
  Sources: 'fill: what was read (address and date), what was taken and under which licence, which of our packages are reused, and what is written anew and why.',
};

/** A follower of the given standards, at format 1, with the entry sections and `fill:` markers. */
export function followerFiles(id: string, follows: readonly string[], keys: Record<string, string> = {}, o: FollowerOptions = {}): Map<string, string> {
  const files = new Map<string, string>();
  const names = [...Object.keys(FOLLOWER_SECTIONS), ...Object.keys(o.sections ?? {}).filter((s) => !(s in FOLLOWER_SECTIONS))];
  files.set('package.md', `---
type: Package
format: 1
id: ${id}
version: 0.1.0
title: ${JSON.stringify(o.title ?? 'fill: the name a person sees')}
icon: icon.svg
description: ${JSON.stringify(o.description ?? 'fill: one sentence: what the package gives a person, and when to install it.')}
follows: [${[...new Set(['std-package@^1', ...follows])].join(', ')}]
${Object.entries(keys).map(([k, v]) => `${k}:${v.startsWith('\n') ? '' : ' '}${v}\n`).join('')}---

${names.map((s) => `## ${s}\n\n${o.sections?.[s] ?? FOLLOWER_SECTIONS[s]}\n`).join('\n')}`);
  files.set('icon.svg', ICON('#4D8FD7'));
  return files;
}

/** Every file of the kit of a new standard. */
export function kitFiles(o: KitOptions): Map<string, string> {
  const norms = o.norms ?? exampleNorms(o);
  const judgeId = `${o.prefix}-J01`;
  const files = new Map<string, string>();
  const rules = `pages/norms/rules/${o.id}`;
  files.set('package.md', `---
type: Package
format: 1
id: ${o.id}
version: 0.1.0
title: "${titleOf(o.name)} standard"
icon: icon.svg
description: "fill: one sentence: what a follower of this standard gives, and to whom."
requires: {std-standard: ^1.0.0}
follows: [${['std-package@^1', 'std-standard@^1', ...(o.follows ?? [])].join(', ')}]
standard:
  name: ${o.name}
  page: ${o.family}/conventions/${o.name}
  fields: standard/fields.schema.json
  check: standard/check.ts
  level: check
hooks:
  - {name: ${o.name}-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/${o.id}/${o.prefix}-R01.md, timeout: 20}
---

# ${titleOf(o.name)} standard

## What it is

fill: one paragraph: what ${an(o.name)} is, who makes one, and who reads it.

## Why it exists

${FOLLOWER_SECTIONS['Why it exists']}

## File map

- \`standard/fields.schema.json\`: the header keys a follower carries; \`standard/check.ts\`: the check.
- \`actions/fix-${o.name}.ts\` (fix), \`actions/new.ts\` (scaffold), \`actions/doctor.ts\` (doctor),
  \`hooks/pre-commit.ts\` (the hook), \`judges/${o.name}.md\` (the judge rule).
- \`pages/${o.family}/conventions/${o.name}.md\`: the brief; \`${rules}/\`: one rule page per norm.

## Start here

Read the brief, then \`standard/check.ts\`. A new follower: \`bun ${o.id}/actions/new.ts <id> --apply\` in a packages
folder; then \`bun ${o.id}/actions/doctor.ts <id>\` says what is left.

## Conventions

fill: the names, formats and rules a follower of ${o.id} keeps, beyond the norms.

## Checks

\`bun test\` here proves the check; \`bun standard/check.ts <follower>\` judges one follower by hand.

## Examples

fill: one short worked example: a follower's header, a finding, and the fix that repairs it.

## Related

- \`std-standard\`: the kit the check, the fix, the scaffold and the doctor are built on.

## Sources

${FOLLOWER_SECTIONS.Sources}
`);
  files.set('icon.svg', ICON('#9A6DD7'));
  files.set('standard/fields.schema.json', `${JSON.stringify({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: `Header keys claimed by ${o.id}`,
    'x-norm': `${o.prefix}-R01`,
    type: 'object',
    required: [o.name],
    properties: { [o.name]: { type: 'string', minLength: 1, description: `fill: what the key ${o.name} says` } },
  }, null, 2)}\n`);
  files.set('standard/check.ts', checkFile(o));
  files.set(`actions/fix-${o.name}.ts`, fixFile(o));
  files.set('actions/new.ts', newFile(o));
  files.set('actions/doctor.ts', doctorFile(o));
  files.set('hooks/pre-commit.ts', hookFile(o));
  files.set(`judges/${o.name}.md`, judgePage(o, judgeId));
  files.set(`pages/${o.family}/conventions/${o.name}.md`, briefPage(o));
  for (const [ruleId, norm] of Object.entries(norms)) files.set(`${rules}/${ruleId}.md`, rulePage(o.id, ruleId, norm, { enforcer: 'standard/check.ts' }));
  files.set(`${rules}/${judgeId}.md`, rulePage(o.id, judgeId, judgeNorm(o), { enforcer: `judges/${o.name}.md`, kind: 'judge' }));
  const laid = [...files.keys(), 'test/check.test.ts'].filter((p) => p !== 'icon.svg').sort();
  files.set('test/check.test.ts', testFile(o, laid.filter((p) => p !== 'test/check.test.ts')));
  return files;
}
