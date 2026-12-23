// The check of std-contract: judges a contract (a package that follows `std-contract@^1`) by the suite format of
// checks.md section 4 and the rules of the contract graph (shtuks/projects/shtukbase-standard/specs/contract-graph/
// index.md, section 4). It imports the contract's suite to read its cases, and runs none of them: running them is
// std-implementation's check, on each follower.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  checkMain, findPackage, followsOf, freshImport, NORM_ID, readText, splitPage,
  type Context, type Norm, type Standard, type Subject,
} from '../../std-standard/lib/kit.ts';

const ID = 'std-contract';
/** The seventeen families of the contract graph (graph.ts, FAMILIES): the area of a contract's `standard.page`. */
export const FAMILIES = ['ai', 'agents', 'app', 'ui', 'data', 'security', 'infra', 'observability', 'spend', 'messaging', 'web',
  'documents', 'finance', 'commerce', 'people', 'registers', 'research'];
/** Base, extension, extension of it (rule R7). */
const MAX_DEPTH = 3;

export const norms: Record<string, Norm> = {
  'CT-R01': {
    band: 'missing', title: 'A suite of cases',
    expects: 'standard.suite names a file that exports cases, a list (the suite format of checks.md section 4)',
    because: 'One shape for every suite lets one runner judge every follower of every contract.',
    rail: 'Export const cases = [...] from conformance/suite.ts; keep an older conforms() only as a wrapper over the cases.',
  },
  'CT-R02': {
    band: 'missing', title: 'Every case is complete',
    expects: 'every case has a unique id, a norm that is a ruleId, a one-sentence expects and a run function',
    because: "The runner keys a finding by the case's id and names the case's norm; a case without them gives a finding nobody can place.",
    rail: 'Write each case as {id, norm, expects, run}.',
  },
  'CT-R03': {
    band: 'missing', fix: `${ID}/fix-cases`, title: 'A case for a refused request',
    expects: "the suite has a case for a refused request (an id with 'refused'), and one for an unknown version (an id with 'unknown-version') when src/ exports a wire version",
    because: 'A follower that accepts what the contract refuses passes every happy case and still breaks every caller.',
    rail: 'Add a case that sends what the contract must refuse and expects the refusal; fix-cases lays it red until written.',
  },
  'CT-R04': {
    band: 'missing', title: 'The surface is typed',
    expects: 'src/index.ts exports the types a follower implements (a bundle only re-exports its members)',
    because: 'Followers and callers compile against the types; a contract without them is a description, not a surface.',
    rail: 'Export the interface of the contract from src/index.ts.',
  },
  'CT-R05': {
    band: 'missing', title: 'An extension or a bundle is what it says',
    expects: 'a contract that follows one contract (an extension) exports types of its own; a contract that follows two or more (a bundle) exports none of its own and only re-exports its members',
    because: 'An extension that adds nothing, or a bundle with operations of its own, is a contract in the wrong shape (rule R6): split it or fold it.',
    rail: 'Give an extension its own types; give a bundle none, and put cases that need two members in its suite.',
  },
  'CT-R06': {
    band: 'missing', title: 'A family',
    expects: `the area of standard.page is one of the families of the contract graph: ${FAMILIES.join(', ')}`,
    because: 'The catalogue, the Hub and the map group contracts by family; a contract outside them is lost (rule R3).',
    rail: 'Put the brief at <family>/conventions/<name>.',
  },
  'CT-R07': {
    band: 'missing', title: 'No upward reference',
    expects: 'follows and requires name only standards and contracts, never an implementation (rule R2)',
    because: 'A contract that names an implementation ties every follower to one of them; the graph points from followers to contracts only.',
    rail: 'Name the contract the implementation follows instead.',
  },
  'CT-R08': {
    band: 'missing', title: 'No cycle, no deeper than three',
    expects: 'the contracts it follows form no cycle, and an extension is at most an extension of an extension (rules R1 and R7)',
    because: 'A cycle has no first suite to run; deep chains of extensions make every follower serve every level.',
    rail: 'Follow the base contract directly, or make the deep one a bundle.',
  },
  'CT-R09': {
    band: 'fallbacks', title: 'Its own implementation is a follower',
    expects: 'a contract that ships an implementation of itself follows itself and has its adapter conformance/<id>.adapter.ts',
    because: 'An implementation inside the contract is judged like any other only through an adapter.',
    rail: 'List the contract in its own follows and add the adapter, or move the implementation to a package of its own.',
  },
};

/** The cases a suite exports, or why it exports none. */
export async function casesOf(dir: string, suite: string): Promise<{ cases?: any[]; problem?: string }> {
  try {
    const mod = await freshImport(join(dir, suite));
    if (Array.isArray(mod.cases)) return { cases: mod.cases };
    return { problem: typeof mod.conforms === 'function' ? 'exports conforms() and no cases (the older shape)' : 'exports no cases' };
  } catch (e) {
    return { problem: `does not load: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}` };
  }
}

/** Declarations of its own that a module exports, as against re-exports (`export ... from`). */
function ownExports(source: string): string[] {
  return [...source.matchAll(/^export\s+(?:declare\s+)?(?:type|interface|function|const|let|class|enum|abstract\s+class|async\s+function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
}

const isContract = (header: Record<string, any>) => Boolean(header.standard?.suite) || followsOf(header).some((f) => f.id === 'std-contract');
const isStandard = (header: Record<string, any>) => Boolean(header.standard);

/** The depth of the chain of extensions under a contract (1 for a contract that extends none); throws on a cycle. */
function depthOf(id: string, roots: readonly string[], seen: readonly string[] = []): number {
  if (seen.includes(id)) throw new Error(`${[...seen, id].join(' -> ')}`);
  const dir = findPackage(id, roots);
  if (!dir) return 1;
  const header = splitPage(readText(join(dir, 'package.md')) ?? '')?.header ?? {};
  const bases = followsOf(header).map((f) => f.id).filter((b) => b !== id && (() => {
    const at = findPackage(b, roots);
    return at ? isContract(splitPage(readText(join(at, 'package.md')) ?? '')?.header ?? {}) : false;
  })());
  if (bases.length !== 1) {
    for (const b of bases) depthOf(b, roots, [...seen, id]);
    return 1;
  }
  return 1 + depthOf(bases[0], roots, [...seen, id]);
}

export async function judgeContract(subject: Subject, ctx: Context): Promise<void> {
  const h = subject.header;
  const block = h.standard ?? {};
  const roots = [dirname(subject.dir), ...ctx.roots];

  // CT-R01, CT-R02, CT-R03: the suite.
  if (typeof block.suite !== 'string' || !existsSync(join(subject.dir, block.suite))) {
    ctx.find('CT-R01', 'package.md', typeof block.suite === 'string' ? `standard.suite names ${block.suite}, which is not in the package` : 'standard: has no suite', { key: 'standard.suite' });
    ctx.skip('CT-R02');
    ctx.skip('CT-R03');
  } else {
    const { cases, problem } = await casesOf(subject.dir, block.suite);
    if (!cases) {
      ctx.find('CT-R01', block.suite, `the suite ${problem}`, { key: 'cases' });
      ctx.skip('CT-R02');
      ctx.skip('CT-R03');
    } else {
      const ids = new Set<string>();
      cases.forEach((c, i) => {
        const at = typeof c?.id === 'string' && c.id ? c.id : `#${i + 1}`;
        const problems: string[] = [];
        if (typeof c?.id !== 'string' || !c.id) problems.push('no id');
        else if (ids.has(c.id)) problems.push('an id another case has');
        else ids.add(c.id);
        if (typeof c?.norm !== 'string' || !NORM_ID.test(c.norm)) problems.push(`norm ${JSON.stringify(c?.norm ?? null)} is not a ruleId`);
        if (typeof c?.expects !== 'string' || !c.expects.trim()) problems.push('no expects');
        if (typeof c?.run !== 'function') problems.push('no run function');
        if (problems.length) ctx.find('CT-R02', block.suite, `the case ${at}: ${problems.join(', ')}`, { key: at });
      });
      const bundle = followsOf(h).filter((f) => f.id !== subject.id && (() => {
        const at = findPackage(f.id, roots);
        return at ? isContract(splitPage(readText(join(at, 'package.md')) ?? '')?.header ?? {}) : false;
      })()).length >= 2;
      if (!bundle && !cases.some((c) => String(c?.id ?? '').includes('refused'))) ctx.find('CT-R03', block.suite, 'no case for a refused request', { key: 'refused' });
      const wire = /^export\s+const\s+(?:WIRE_)?VERSION\b/m.test(readText(join(subject.dir, 'src/index.ts')) ?? '');
      if (wire && !cases.some((c) => String(c?.id ?? '').includes('unknown-version'))) ctx.find('CT-R03', block.suite, 'src/index.ts exports a wire version and no case sends an unknown one', { key: 'unknown-version' });
    }
  }

  // CT-R04, CT-R05: the surface and the relations.
  const contracts = followsOf(h).map((f) => f.id).filter((id) => id !== subject.id).filter((id) => {
    const at = findPackage(id, roots);
    return at ? isContract(splitPage(readText(join(at, 'package.md')) ?? '')?.header ?? {}) : false;
  });
  const source = readText(join(subject.dir, 'src/index.ts'));
  const own = ownExports(source ?? '');
  if (contracts.length >= 2) {
    if (own.length) ctx.find('CT-R05', 'src/index.ts', `a bundle of ${contracts.join(', ')} exports ${own.join(', ')} of its own`, { key: 'bundle' });
  } else {
    if (source === undefined) ctx.find('CT-R04', 'src/index.ts', 'the contract has no src/index.ts', { key: 'src' });
    else if (!own.length) ctx.find(contracts.length === 1 ? 'CT-R05' : 'CT-R04', 'src/index.ts', contracts.length === 1 ? `an extension of ${contracts[0]} exports nothing of its own` : 'src/index.ts exports no type', { key: 'types' });
  }

  // CT-R06: the family.
  const family = typeof block.page === 'string' ? block.page.split('/conventions/')[0] : '';
  if (!FAMILIES.includes(family)) ctx.find('CT-R06', 'package.md', `the family ${JSON.stringify(family || null)} is not one of the contract graph`, { key: 'standard.page' });

  // CT-R07: no upward reference.
  const named = [...new Set([...followsOf(h).map((f) => f.id), ...Object.keys(h.requires && typeof h.requires === 'object' ? h.requires : {})])].filter((id) => id !== subject.id).sort();
  for (const id of named) {
    const at = findPackage(id, roots);
    if (!at) continue;
    if (!isStandard(splitPage(readText(join(at, 'package.md')) ?? '')?.header ?? {})) ctx.find('CT-R07', 'package.md', `names ${id}, which is no standard or contract`, { key: id });
  }

  // CT-R08: cycles and depth.
  try {
    const depth = depthOf(subject.id, roots);
    if (depth > MAX_DEPTH) ctx.find('CT-R08', 'package.md', `the chain of extensions under it is ${depth} deep`, { key: 'depth' });
  } catch (e) {
    ctx.find('CT-R08', 'package.md', `the contracts ${e instanceof Error ? e.message : String(e)} follow each other in a cycle`, { key: 'cycle' });
  }

  // CT-R09: its own implementation.
  if (followsOf(h).some((f) => f.id === subject.id) && !existsSync(join(subject.dir, 'conformance', `${subject.id}.adapter.ts`)))
    ctx.find('CT-R09', 'conformance', `it follows itself and has no conformance/${subject.id}.adapter.ts`, { key: 'adapter' });
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeContract };

if (import.meta.main) process.exitCode = await checkMain(standard);
