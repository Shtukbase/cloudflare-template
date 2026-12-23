// The files of a new contract: the kit of std-standard with a suite in place of a check (package format 1, checks.md
// section 4). It starts whole and small: things that are made, read and listed, five cases, a follower in memory that passes
// them and the ways to break it, each found by its case. Every text is a pure function of its options; a fact only a person
// or an agent can give is a `fill:` marker.
import { rulePage, type Norm } from '../../std-standard/lib/kit.ts';
import { an, briefPage, FOLLOWER_SECTIONS, ICON, kitOptions, titleOf, type KitOptions } from '../../std-standard/lib/scaffold.ts';
import { FAMILIES } from '../standard/check.ts';

const FILL = `// ${'fill'}: `;

export const typeName = (name: string) => name.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'Contract';

/** Why a contract cannot stand in this family (CT-R06); nothing when it can. */
export const familyIssue = (family: string): string | undefined =>
  FAMILIES.includes(family) ? undefined : `${family ? `${family} is no family of the contract graph` : 'the family is not given'}; the families: ${FAMILIES.join(', ')}`;

export function contractOptions(id: string, o: { name?: string; family?: string; prefix?: string } = {}): KitOptions {
  return kitOptions(id, { family: 'data', ...o });
}

export function contractNorms(o: KitOptions): Record<string, Norm> {
  const follower = `a follower of the ${o.name} contract`;
  return {
    [`${o.prefix}-R01`]: {
      band: 'missing', title: 'What was made is there', expects: 'what was made is in the list and is read by its id, with every field it was given',
      because: 'The caller goes on with the answer; a field that is lost in silence is found when it is needed.', rail: 'Answer with what the system keeps, read again, not with the input.',
    },
    [`${o.prefix}-R02`]: {
      band: 'missing', title: 'Asked twice, made once', expects: 'the same request with the same key makes one thing and answers with it again',
      because: 'After a lost answer every caller asks again, and a second thing costs money or breaks the first.', rail: 'Keep the key where the thing is kept, and look for it first.',
    },
    [`${o.prefix}-R03`]: {
      band: 'missing', title: 'A wrong question is refused', expects: 'an unknown id is `not_found` and an input outside the contract is `invalid`, before anything is changed',
      because: 'An empty answer to a wrong question reads as "there is nothing", and the caller acts on it.', rail: 'Check the input first, with the function of the contract.',
    },
    [`${o.prefix}-R04`]: {
      band: 'missing', title: 'Away is not empty', expects: 'a system that does not answer is `unavailable`, never an empty answer',
      because: `A caller that takes silence for an empty list makes everything anew.`, rail: `Turn every failure of the outside into an error of the contract; ${follower} never catches one to answer nothing.`,
    },
    [`${o.prefix}-R05`]: {
      band: 'missing', title: 'A wrong key is told apart and never shown', expects: 'a wrong key is `refused`, and the key is in no error',
      because: 'Errors are read by people and models and are kept in logs.', rail: 'Write the message yourself; never pass on the text of a request.',
    },
  };
}

/** `version`: of std-contract, whose helpers the suite uses. */
export function contractFiles(o: KitOptions, version = '1.0.6'): Map<string, string> {
  const T = typeName(o.name), one = T.charAt(0).toLowerCase() + T.slice(1), norms = contractNorms(o);
  const say = (sentence: string) => sentence.replace(/'/g, "\\'");
  const files = new Map<string, string>();
  const rules = `pages/norms/rules/${o.id}`;
  files.set('package.md', `---
type: Package
format: 1
id: ${o.id}
version: 0.1.0
title: "${titleOf(o.name)} contract"
icon: icon.svg
description: "fill: one sentence: what the contract lets a package do, whoever implements it."
requires: {std-contract: ^${version}, std-standard: ^1.0.0}
follows: [std-package@^1, std-standard@^1, std-contract@^1]
standard:
  name: ${o.name}
  page: ${o.family}/conventions/${o.name}
  suite: conformance/suite.ts
  level: strict
---

# ${titleOf(o.name)} contract

## What it is

fill: one paragraph: what ${an(o.name)} does, who calls it, and who implements it.

## Why it exists

${FOLLOWER_SECTIONS['Why it exists']}

## File map

- \`src/index.ts\`: the type \`${T}\`, what every follower implements; its errors, and what a follower hands the suite.
- \`conformance/suite.ts\`: the cases every follower passes; \`conformance/fake.ts\`: a follower in memory, and the ways to break it.
- \`pages/${o.family}/conventions/${o.name}.md\`: the brief; \`${rules}/\`: one page per norm.

## Start here

Read \`src/index.ts\` (the type \`${T}\`), then \`conformance/suite.ts\`. A follower ships
\`conformance/${o.id}.adapter.ts\`; \`bun ../std-contract/lib/runner.ts . <follower>\` runs the suite on it.

## Conventions

${FOLLOWER_SECTIONS.Conventions}

## Checks

\`bun test\` here; \`bun ../std-contract/standard/check.ts .\` judges the contract.

## Examples

fill: one short worked example: a call, its answer, and a call the contract refuses.

## Related

fill: the implementations there are, and the contracts this one stands beside.

## Sources

${FOLLOWER_SECTIONS.Sources}
`);
  files.set('icon.svg', ICON('#C2617A'));
  files.set('src/index.ts', `// The surface of ${o.id}: what every follower implements, and what each of them needs to do it the same way. Pure: no IO.

${FILL}the thing this contract is about, with the fields a caller decides by, in one shape whatever a system calls them. What a system does
// not say is null, never a guess.
export type ${T}Item = {
  id: string;
  /** As a person named it. */
  name: string;
  /** ISO 8601 with an offset. */
  madeAt: string;
};
export type New${T}Item = {
  name: string;
  /** Chosen by the caller: the same key means the same request, asked again after a lost answer. */
  key: string;
};

${FILL}what a caller asks of it. Keep what every system of this kind can; what only some can is an optional method and a feature of the suite.
export interface ${T} {
  list(): Promise<${T}Item[]>;
  get(id: string): Promise<${T}Item>;
  create(asked: New${T}Item): Promise<${T}Item>;
}

/** \`invalid\`: the question is wrong. \`not_found\`: there is nothing with this id. \`refused\`: the key is wrong or lacks a right. \`unavailable\`: ask later. */
export type ${T}ErrorCode = 'invalid' | 'not_found' | 'refused' | 'unavailable';
export class ${T}Error extends Error {
  constructor(readonly code: ${T}ErrorCode, message: string) { super(message); this.name = '${T}Error'; }
}

// ── what every follower needs ──────────────────────────────────────

/** The request as every follower takes it, or \`invalid\` with the reason: before anything is changed. */
export function askedOf(asked: New${T}Item): New${T}Item {
  const name = typeof asked?.name === 'string' ? asked.name.trim() : '';
  if (!name) throw new ${T}Error('invalid', '\`name\` is empty');
  if (typeof asked.key !== 'string' || !asked.key) throw new ${T}Error('invalid', '\`key\` is empty: a repeat could not be told from a new request');
  return { name, key: asked.key };
}

// ── what a follower hands the suite ────────────────────────────────────────

export type ${T}Subject = {
  /** With nothing in it yet. */
  ${one}: ${T};
  /** The same when its system does not answer. */
  down: ${T};
  /** The same with a wrong key, and that key; absent when there are no keys, and then the feature \`keys\` is not named. */
  refused?: { ${one}: ${T}; secret: string };
};
`);
  files.set('conformance/suite.ts', `// The conformance suite of ${o.id} (package format 1, checks.md section 4): every follower runs it through its
// adapter conformance/${o.id}.adapter.ts; the runner is std-contract's. A case passes when run returns.
import { equal, refusal } from '../../std-contract/lib/suite.ts';
import { ${T}Error, type ${T}Subject } from '../src/index.ts';

type Case = { id: string; norm: string; expects: string; needs?: string; band?: 'missing' | 'fallbacks'; run(subject: ${T}Subject, env: { tmp: string; target: string }): void | Promise<void> };

${FILL}the cases of the subject, in its words: what a caller relies on, what happens twice, what is refused. Each has a way to break it in fake.ts.
export const cases: Case[] = [
  {
    id: '${o.name}.made', norm: '${o.prefix}-R01', expects: '${say(norms[`${o.prefix}-R01`]!.expects)}',
    async run({ ${one} }) {
      const made = await ${one}.create({ name: 'First', key: 'k-1' });
      equal(made.name, 'First', 'the name of what was made');
      equal(await ${one}.get(made.id), made, 'the same read by its id');
      equal(await ${one}.list(), [made], 'the list');
    },
  },
  {
    id: '${o.name}.once', norm: '${o.prefix}-R02', expects: '${say(norms[`${o.prefix}-R02`]!.expects)}',
    async run({ ${one} }) {
      const first = await ${one}.create({ name: 'First', key: 'k-1' });
      equal(await ${one}.create({ name: 'First', key: 'k-1' }), first, 'the answer to the same request');
      await ${one}.create({ name: 'First', key: 'k-2' });
      equal((await ${one}.list()).length, 2, 'things after two requests, one of them asked twice');
    },
  },
  {
    id: '${o.name}.refused', norm: '${o.prefix}-R03', expects: '${say(norms[`${o.prefix}-R03`]!.expects)}',
    async run({ ${one} }) {
      await refusal('an unknown id', () => ${one}.get('nothing-has-this-id'), ${T}Error, 'not_found');
      await refusal('an empty name', () => ${one}.create({ name: ' ', key: 'k-1' }), ${T}Error, 'invalid');
      equal(await ${one}.list(), [], 'the list after a refused request');
    },
  },
  {
    id: '${o.name}.down', norm: '${o.prefix}-R04', expects: '${say(norms[`${o.prefix}-R04`]!.expects)}',
    async run({ down }) {
      await refusal('the list of a system that is away', () => down.list(), ${T}Error, 'unavailable');
      await refusal('a request to a system that is away', () => down.create({ name: 'First', key: 'k-1' }), ${T}Error, 'unavailable');
    },
  },
  {
    id: '${o.name}.key', norm: '${o.prefix}-R05', needs: 'keys', expects: '${say(norms[`${o.prefix}-R05`]!.expects)}',
    async run({ refused }) {
      if (!refused) throw new Error('the feature \`keys\` is named, and the adapter gives no \`refused\`');
      const error = await refusal('a question with a wrong key', () => refused.${one}.list(), ${T}Error, 'refused');
      if (error.message.includes(refused.secret)) throw new Error('the key is in the message of the error');
    },
  },
];
`);
  files.set('conformance/fake.ts', `// The smallest follower of ${o.id}: everything in memory. \`breaks\` spoils it in one way at a time, to prove that the suite notices.
import { askedOf, ${T}Error, type ${T}, type ${T}Item, type ${T}Subject } from '../src/index.ts';

export const BREAKS = ['cuts-the-name', 'makes-a-second-one', 'unknown-is-empty', 'takes-an-empty-name', 'empty-when-away', 'empty-when-refused', 'key-in-the-error'] as const;
export type Breaks = (typeof BREAKS)[number];
export const features = ['keys'];
export const runsOn = ['any'];
const SECRET = 'demo-other-key';

export function subject(breaks?: Breaks): ${T}Subject {
  const is = (name: Breaks) => breaks === name;
  const open = (how: 'well' | 'down' | 'refused'): ${T} => {
    const kept = new Map<string, ${T}Item>();
    const reach = () => {
      if (how === 'down' && !is('empty-when-away')) throw new ${T}Error('unavailable', 'the system does not answer');
      if (how === 'refused' && !is('empty-when-refused')) throw new ${T}Error('refused', is('key-in-the-error') ? \`the key \${SECRET} is wrong\` : 'the key is wrong');
    };
    return {
      async list() { reach(); return structuredClone([...kept.values()]); },
      async get(id) {
        reach();
        const found = [...kept.values()].find((item) => item.id === id);
        if (!found && !is('unknown-is-empty')) throw new ${T}Error('not_found', 'there is nothing with this id');
        return structuredClone(found as ${T}Item);
      },
      async create(asked) {
        const { name, key } = is('takes-an-empty-name') ? asked : askedOf(asked);
        reach();
        const again = kept.get(key);
        if (again && !is('makes-a-second-one')) return structuredClone(again);
        const made = { id: \`${o.name}-\${kept.size + 1}\`, name: is('cuts-the-name') ? name.slice(0, 2) : name, madeAt: '2026-12-09T10:00:00Z' };
        kept.set(again ? \`\${key} again\` : key, made);
        return structuredClone(made);
      },
    };
  };
  return { ${one}: open('well'), down: open('down'), refused: { ${one}: open('refused'), secret: SECRET } };
}
export const create = async () => ({ subject: subject() });
`);
  files.set(`pages/${o.family}/conventions/${o.name}.md`, briefPage(o, {
    'What it covers': `fill: one paragraph: which systems follow the ${o.name} contract, what a caller does with them through it, and what is outside it.`,
    Gives: `| Method | Answer |
|---|---|
| \`list()\` | fill: what there is, as it is now |
| \`get(id)\` | fill: one of them; \`not_found\` when there is none |
| \`create({name, key})\` | fill: what was made; the same again for the same \`key\` |

The types and the error \`${T}Error\` are in \`src/index.ts\`. Every failure is one of its codes: \`invalid\`, \`not_found\`, \`refused\`, \`unavailable\`.`,
    Expects: 'fill: what the caller gives, named exactly: keys, times with an offset, names; everything else is not promised.',
    'Free to choose': 'Where the things are kept, how the system is reached, and any method of its own. fill: what else a follower may do its own way.',
    'Make an alternative': `1. \`shtuk new impl <id> --contract ${o.id} --apply\` in the packages folder lays the class, the adapter and the cases as tests.
2. Write one method at a time; \`askedOf\` checks the input. \`conformance/fake.ts\` shows the smallest follower that keeps the contract.
3. The adapter gives the suite a fresh \`${T}Subject\`: empty, one whose system is away, and one with a wrong key (feature \`keys\`). Play
   the system with a stand-in; the suite reaches no network.`,
    Health: `| Norm | A finding means |
|---|---|
| ${o.prefix}-R01 | something that was made is lost, or a field of it |
| ${o.prefix}-R02 | a request asked again made a second thing |
| ${o.prefix}-R03 | a wrong question got an answer |
| ${o.prefix}-R04 | silence of the system is shown as "nothing" |
| ${o.prefix}-R05 | a wrong key is not told apart, or is shown |`,
  }));
  for (const [ruleId, norm] of Object.entries(contractNorms(o))) files.set(`${rules}/${ruleId}.md`, rulePage(o.id, ruleId, norm, { enforcer: 'conformance/suite.ts', sphere: o.family }));
  files.set('test/suite.test.ts', `// The suite on the follower in memory, kept and broken on purpose: each break is found by the case for it, and every norm has one.
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fillMarkers } from '../../std-standard/lib/kit.ts';
import { BREAKS, subject, type Breaks } from '../conformance/fake.ts';
import { cases } from '../conformance/suite.ts';

const env = { tmp: mkdtempSync(join(tmpdir(), '${o.id}-')), target: 'any' };
afterAll(() => rmSync(env.tmp, { recursive: true, force: true }));
describe('the follower in memory keeps the contract', () => { for (const c of cases) test(\`\${c.norm} \${c.id}: \${c.expects}\`, () => c.run(subject(), env)); });

describe('a follower that breaks one rule is found by the case for it', () => {
  const found: Record<Breaks, string> = {
    'cuts-the-name': '${o.name}.made', 'makes-a-second-one': '${o.name}.once', 'unknown-is-empty': '${o.name}.refused', 'takes-an-empty-name': '${o.name}.refused',
    'empty-when-away': '${o.name}.down', 'empty-when-refused': '${o.name}.key', 'key-in-the-error': '${o.name}.key',
  };
  test('every norm has one', () => {
    expect([...new Set(Object.values(found).map((id) => cases.find((c) => c.id === id)!.norm))].sort()).toEqual([...new Set(cases.map((c) => c.norm))].sort());
  });
  for (const breaks of BREAKS) test(\`\${breaks}: \${found[breaks]}\`, () => {
    expect((async () => cases.find((c) => c.id === found[breaks])!.run(subject(breaks), env))()).rejects.toThrow();
  });
});

test('no fill: marker is left in the files the scaffold laid', () => {
  expect(fillMarkers(join(import.meta.dir, '..'), ${JSON.stringify(['package.md', 'src/index.ts', 'conformance/suite.ts', `pages/${o.family}/conventions/${o.name}.md`])})).toEqual([]);
});
`);
  return files;
}
