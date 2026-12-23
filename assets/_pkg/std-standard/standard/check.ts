// The check of std-standard: judges a standard (a package that follows `std-standard@^1`) by the kit every standard
// carries (shtuks/projects/shtukbase-standard/specs/package-format-v1/standards-catalogue.md and index.md section 4).
// It reads the follower's files; to learn which norms the follower's check reports and which fixes it names, it
// imports the follower's check module (a kit check exports `standard`) or its suite (`cases`), and runs neither.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  actionsOf, checkMain, CODE, enforcerOf, FIX, follows, freshImport, NORM_ID, readText, resolveFix, splitPage, walk,
  type Context, type Norm, type Standard, type Subject,
} from '../lib/kit.ts';
import { SIX } from '../lib/scaffold.ts';

const ID = 'std-standard';
const BLOCK_KEYS = ['name', 'page', 'fields', 'check', 'suite', 'level', 'choice'];
const BASE_KEYS = ['id', 'version', 'format', 'title', 'icon', 'command', 'requires', 'includes', 'follows', 'standard', 'questions', 'actions', 'needs', 'checks', 'contributes'];
const LEVELS = ['MUST', 'SHOULD', 'MAY'];
const KINDS = ['gate', 'judge', 'hook', 'sensor'];

export const norms: Record<string, Norm> = {
  'STD-R01': {
    band: 'missing', title: 'A standard: block with a name and a brief',
    expects: 'the header has a standard: block with name (lower-case letters, digits and -) and page (<family>/conventions/<name>), and no key but name, page, fields, check, suite, level and choice',
    because: 'The block is what makes a package a standard: the tool reads the role from name and an agent finds the brief from page.',
    rail: 'Write standard: {name, page: <family>/conventions/<name>, check or suite, level}.',
  },
  'STD-R02': {
    band: 'missing', fix: `${ID}/fix-brief`, title: 'The brief has the six sections',
    expects: 'the brief pages/<page>.md is a Convention page with the six sections in order: What it covers, Gives, Expects, Free to choose, Make an alternative, Health',
    because: 'The brief is what a person or an agent reads to make the next follower without reading the first one to the end.',
    rail: 'Lay the brief with fix-brief, then write each section.',
  },
  'STD-R03': {
    band: 'missing', fix: `${ID}/fix-kit`, title: 'Every norm has a rule page',
    expects: 'every norm the check or the suite reports has a rule page pages/norms/rules/<id>/<ruleId>.md',
    because: 'A finding names a norm; the rule page is where a person reads what it means, why, and how to keep it.',
    rail: 'Declare each norm in the check; fix-kit lays the missing rule pages from the declarations.',
  },
  'STD-R04': {
    band: 'missing', title: 'Rule pages are well-formed',
    expects: 'every rule page has type: Rule, a ruleId equal to its file name, a level MUST, SHOULD or MAY, an enforcerKind gate, judge, hook or sensor, and enforcers that name files the package has',
    because: "norms-core reads these keys; an enforcer that does not exist is a rule that stops nothing (NS-R07).",
    rail: 'Name each enforcer as .shtukbase/packages/<id>/<path>, a file of this package.',
  },
  'STD-R05': {
    band: 'missing', title: 'The paths of the block exist and the fields schema claims only its own keys',
    expects: 'every path the standard: block names exists in the package; fields is a JSON Schema with a properties map and a top-level x-norm, and claims no base key',
    because: 'The tool applies fields before the check runs; a schema that redefines a base key changes what every package means.',
    rail: 'Keep fields to the keys this standard adds, with x-norm naming the norm that a broken key breaks.',
  },
  'STD-R06': {
    band: 'fallbacks', title: 'A standard judges something',
    expects: 'the standard has fields, a check or a suite; without any it is a pointer that lists followers and judges none',
    because: 'A pointer is a fine start, but nothing tells a follower that it keeps the standard.',
    rail: 'Add standard/check.ts built on std-standard/lib/kit.ts.',
  },
  'STD-R07': {
    band: 'missing', title: 'Every fix a finding names exists',
    expects: 'every fix a norm names (<package>/<action>) is an action of class fix of a package at hand',
    because: 'Automations run the fix a finding names without a person; a name that leads nowhere stops the line.',
    rail: 'Give each fixable norm fix: <package>/<action>, and lay the action with helper: fix.',
  },
  'STD-R08': {
    band: 'fallbacks', fix: `${ID}/fix-kit`, title: 'A scaffold lays a follower',
    expects: 'an action with helper: scaffold lays a new follower with fill: markers (a contract has none: std-implementation lays the adapter of any contract)',
    because: 'The cheapest follower is one laid by a script and finished by an agent where the markers say.',
    rail: 'Keep actions/new.ts: new <id> [--apply].',
  },
  'STD-R09': {
    band: 'fallbacks', fix: `${ID}/fix-kit`, title: 'A doctor says what to run next',
    expects: 'an action with helper: doctor reports the band, the fill: markers, the findings with their fixes and the command to run next (a contract uses std-implementation\'s)',
    because: 'An agent or an automation that lands on a follower needs one command that says where it stands.',
    rail: 'Keep actions/doctor.ts, which calls doctorMain of the kit.',
  },
  'STD-R10': {
    band: 'fallbacks', fix: `${ID}/fix-kit`, title: 'A hook wires the check',
    expects: 'the header has a hooks: entry with event pre-commit whose run file exists, so the check judges the followers a commit changes (a contract uses std-implementation\'s)',
    because: 'A check nobody runs is a check that finds nothing; the hook runs it where the change is made.',
    rail: 'Keep hooks/pre-commit.ts and its hooks: entry in the header.',
  },
  'STD-R11': {
    band: 'missing', fix: `${ID}/fix-kit`, title: 'A test proves the check',
    expects: 'a test under test/ runs the check or the suite on a follower that keeps every norm and on one that breaks each',
    because: 'A check is code; without a test that holds a good and a bad follower, a change of it breaks every follower unseen.',
    rail: 'Keep test/check.test.ts with one follower that keeps every norm and one that breaks each.',
  },
  'STD-R12': {
    band: 'fallbacks', fix: `${ID}/fix-kit`, title: 'A judge rule for what a script cannot see',
    expects: 'at least one rule page has enforcerKind: judge and names a judge page of the package (judges/<name>.md); a contract needs none, its suite is its judgement',
    because: 'What a standard asks is partly a matter of reading; a judge rule hands that part to a model or a reviewer instead of a false script.',
    rail: 'Write judges/<name>.md and a rule page <PREFIX>-J01 with enforcerKind: judge.',
  },
};

/** The norms and fixes a standard's own check declares, read from its module or, for another language, its text;
 * a contract's from the `norm` of its cases. */
export async function declared(subject: Subject): Promise<{ norms: Record<string, Norm>; from: string } | undefined> {
  const block = subject.header.standard ?? {};
  const out: Record<string, Norm> = {};
  let from = '';
  if (typeof block.check === 'string' && existsSync(join(subject.dir, block.check))) {
    from = block.check;
    const file = join(subject.dir, block.check);
    if (CODE.test(file)) {
      try {
        const mod = await freshImport(file);
        if (mod.standard?.norms) Object.assign(out, mod.standard.norms);
      } catch { /* a check that does not import is read as text below */ }
    }
    if (!Object.keys(out).length) {
      const text = readText(file) ?? '';
      for (const m of text.matchAll(/\b([A-Z][A-Z0-9]*-R\d{2,3})\b/g)) out[m[1]] ??= { band: 'missing', expects: '' };
    }
  }
  if (typeof block.suite === 'string' && existsSync(join(subject.dir, block.suite))) {
    from ||= block.suite;
    try {
      const mod = await freshImport(join(subject.dir, block.suite));
      for (const c of Array.isArray(mod.cases) ? mod.cases : []) if (typeof c?.norm === 'string') out[c.norm] ??= { band: c.band ?? 'missing', expects: String(c.expects ?? '') };
    } catch { /* the suite is judged by std-contract */ }
  }
  return from ? { norms: out, from } : undefined;
}

function rulePages(subject: Subject): { file: string; header: Record<string, any> | undefined }[] {
  const dir = `pages/norms/rules/${subject.id}`;
  return walk(subject.dir, dir).filter((f) => f.endsWith('.md')).map((f) => ({ file: f, header: splitPage(readText(join(subject.dir, f)) ?? '')?.header }));
}

export async function judgeStandard(subject: Subject, ctx: Context): Promise<void> {
  const block = subject.header.standard;
  const has = (rel: string) => existsSync(join(subject.dir, rel));

  // STD-R01: the block.
  if (!block || typeof block !== 'object' || Array.isArray(block)) {
    ctx.find('STD-R01', 'package.md', 'the header has no standard: block', { key: 'standard' });
    for (const n of Object.keys(norms).filter((n) => n !== 'STD-R01')) ctx.skip(n);
    return;
  }
  if (typeof block.name !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(block.name)) ctx.find('STD-R01', 'package.md', `standard.name is ${JSON.stringify(block.name ?? null)}`, { key: 'standard.name' });
  if (typeof block.page !== 'string' || !/^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9-]+)*\/conventions\/[a-z0-9][a-z0-9-]*$/.test(block.page))
    ctx.find('STD-R01', 'package.md', `standard.page is ${JSON.stringify(block.page ?? null)}, not <family>/conventions/<name>`, { key: 'standard.page' });
  for (const k of Object.keys(block).filter((k) => !BLOCK_KEYS.includes(k)).sort()) ctx.find('STD-R01', 'package.md', `standard.${k} is not a key of the block`, { key: `standard.${k}` });

  // STD-R02: the brief.
  if (typeof block.page === 'string') {
    const rel = `pages/${block.page}.md`;
    const page = splitPage(readText(join(subject.dir, rel)) ?? '');
    if (!page) ctx.find('STD-R02', rel, 'the brief is not in the package', { key: block.page });
    else {
      if (page.header.type !== 'Convention') ctx.find('STD-R02', rel, `the brief has type: ${page.header.type ?? 'nothing'}, not Convention`, { key: 'type', fix: null });
      const heads = [...page.body.matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]);
      const at = SIX.map((s) => heads.indexOf(s));
      const lacking = SIX.filter((_, i) => at[i] < 0);
      if (lacking.length) ctx.find('STD-R02', rel, `the brief lacks the sections ${lacking.join(', ')}`, { key: 'sections' });
      else if (at.some((v, i) => i > 0 && v < at[i - 1])) ctx.find('STD-R02', rel, 'the six sections are out of order', { key: 'order', fix: null });
    }
  }

  // STD-R05 and STD-R06: the paths of the block, the fields schema.
  for (const key of ['fields', 'check', 'suite'] as const)
    if (block[key] !== undefined && (typeof block[key] !== 'string' || !has(block[key]))) ctx.find('STD-R05', 'package.md', `standard.${key} names ${JSON.stringify(block[key])}, which the package does not have`, { key: `standard.${key}` });
  if (typeof block.fields === 'string' && has(block.fields)) {
    let schema: any;
    try { schema = JSON.parse(readText(join(subject.dir, block.fields)) ?? ''); } catch { schema = undefined; }
    if (!schema || typeof schema.properties !== 'object' || Array.isArray(schema.properties)) ctx.find('STD-R05', block.fields, 'the fields schema is not JSON with a properties map', { key: 'properties' });
    else {
      if (typeof schema['x-norm'] !== 'string') ctx.find('STD-R05', block.fields, 'the fields schema has no top-level x-norm', { key: 'x-norm' });
      const base = Object.keys(schema.properties).filter((k) => BASE_KEYS.includes(k)).sort();
      if (base.length) ctx.find('STD-R05', block.fields, `the fields schema claims the base keys ${base.join(', ')}`, { key: 'properties' });
    }
  }
  if (!block.fields && !block.check && !block.suite) ctx.find('STD-R06', 'package.md', 'the standard has no fields, check or suite: it is a pointer');

  // STD-R03, STD-R07: the declared norms, their pages and fixes.
  const decl = await declared(subject);
  const pages = rulePages(subject);
  const pageIds = new Set(pages.map((p) => p.file.replace(/^.*\//, '').replace(/\.md$/, '')));
  if (decl) {
    for (const id of Object.keys(decl.norms).sort()) {
      if (!NORM_ID.test(id)) continue;
      if (!pageIds.has(id)) ctx.find('STD-R03', `pages/norms/rules/${subject.id}/${id}.md`, `the norm ${id} that ${decl.from} reports has no rule page`, { key: id });
      const fix = decl.norms[id].fix;
      if (fix && !(FIX.test(fix) && resolveFix(fix, ctx.roots, { id: subject.id, dir: subject.dir })))
        ctx.find('STD-R07', decl.from, `the norm ${id} names the fix ${fix}, which is no action of class fix at hand`, { key: id });
    }
  } else {
    ctx.skip('STD-R03');
    ctx.skip('STD-R07');
  }

  // STD-R04: the rule pages.
  for (const p of pages) {
    const h = p.header;
    const name = p.file.replace(/^.*\//, '').replace(/\.md$/, '');
    const problems: string[] = [];
    if (!h) problems.push('no header');
    else {
      if (h.type !== 'Rule') problems.push(`type is ${h.type ?? 'absent'}`);
      if (h.ruleId !== name) problems.push(`ruleId is ${h.ruleId ?? 'absent'}, not ${name}`);
      if (!LEVELS.includes(h.level)) problems.push(`level is ${h.level ?? 'absent'}`);
      if (!KINDS.includes(h.enforcerKind)) problems.push(`enforcerKind is ${h.enforcerKind ?? 'absent'}`);
      const enforcers: string[] = Array.isArray(h.enforcers) ? h.enforcers.map(String) : [];
      if (!enforcers.length && !h.plannedEnforcer) problems.push('no enforcers');
      for (const e of enforcers) {
        const at = enforcerOf(e);
        if (at && at.pkg === subject.id && !has(at.path)) problems.push(`the enforcer ${e} is not in the package`);
      }
    }
    if (problems.length) ctx.find('STD-R04', p.file, problems.join('; '), { key: name });
  }

  // STD-R08, STD-R09, STD-R10: the scaffold, the doctor and the hook. A contract's followers are laid, judged and
  // hooked by std-implementation for every contract alike (its fix-adapter, doctor and hook run the suite), so a
  // contract carries none of its own; nor a judge rule (STD-R12): its suite is its judgement.
  const contract = typeof block.suite === 'string' && follows(subject.header, 'std-contract');
  if (contract) for (const n of ['STD-R08', 'STD-R09', 'STD-R10', 'STD-R12']) ctx.skip(n);
  else {
    const actions = actionsOf(subject.dir, subject.header);
    if (!actions.some((a) => a.helper === 'scaffold')) ctx.find('STD-R08', 'actions', 'no action has helper: scaffold', { key: 'scaffold' });
    if (!actions.some((a) => a.helper === 'doctor')) ctx.find('STD-R09', 'actions', 'no action has helper: doctor', { key: 'doctor' });
    const hooks: any[] = Array.isArray(subject.header.hooks) ? subject.header.hooks : [];
    if (!hooks.some((h) => h?.event === 'pre-commit' && typeof h.run === 'string' && has(h.run))) ctx.find('STD-R10', 'package.md', 'no hooks: entry with event pre-commit runs a file of the package', { key: 'hooks' });
  }

  // STD-R11: the test.
  const target = [block.check, block.suite].filter((x): x is string => typeof x === 'string').map((p) => p.replace(/^.*\//, '').replace(/\.[^.]+$/, ''));
  const tests = [...walk(subject.dir, 'test'), ...walk(subject.dir, 'tests')].filter((f) => /\.test\.[cm]?[jt]sx?$/.test(f));
  const proves = tests.some((f) => {
    const text = readText(join(subject.dir, f)) ?? '';
    return target.length ? target.some((t) => text.includes(t)) : true;
  });
  if (!proves) ctx.find('STD-R11', 'test', tests.length ? `no test runs the check: none of its ${tests.length} test files has the word ${target.join(' or ')} in it, the file the standard names` : 'the package has no test', { key: 'test' });

  // STD-R12: a judge rule.
  if (contract) return;
  const judged = pages.some((p) => p.header?.enforcerKind === 'judge' && (Array.isArray(p.header.enforcers) ? p.header.enforcers : [])
    .some((e: unknown) => { const at = enforcerOf(String(e)); return at && at.pkg === subject.id && at.path.startsWith('judges/') && has(at.path); }));
  if (!judged) ctx.find('STD-R12', `pages/norms/rules/${subject.id}`, 'no rule page with enforcerKind: judge names a judge page of the package', { key: 'judge' });
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeStandard };

if (import.meta.main) process.exitCode = await checkMain(standard);
