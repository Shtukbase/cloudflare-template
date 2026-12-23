// The conformance runner (package format 1, checks.md section 4): runs a contract's suite on one follower through the
// follower's adapter, and prints or returns the result object of the check protocol (section 2). One runner for every
// contract: `std-implementation`'s check calls it, and so does `shtuk conform`.
//
// - A fresh subject per case: `create` before, `dispose` after; one case has 60 seconds.
// - An extension (a contract that follows exactly one other contract) runs its base's cases first, then its own,
//   all through the follower's adapter of the extension (contract graph, section 2.1).
// - A bundle (a contract that follows two or more contracts) runs each member's suite through the follower's adapter
//   of that member, then its own cases with a map from member id to subject (contract graph, section 2.2).
// - No adapter: "not judged: no adapter" (a finding of std-implementation, not of the contract). An adapter whose
//   `runsOn` names no target this runner can create: "not judged here: needs <target>".
//
// By hand: `bun lib/runner.ts <contract-folder> <follower-folder> [--roots a,b] [--target desktop]`; it prints the
// result object and exits 0 when no case failed, 1 when one did, 2 when it could not run.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { findPackage, followsOf, freshImport, helperArgs, subjectOf, type Finding, type Result } from '../../std-standard/lib/kit.ts';
import type { Adapter, Case, Created, Env } from './suite.ts';

/** The targets a Bun process on a computer or a server can create a subject on. */
export const HERE = ['any', 'desktop', 'cli', 'vps'];
const ADAPTER_EXT = ['.ts', '.js', '.mjs'];

export type Outcome = { id: string; norm: string; contract: string; status: 'passed' | 'failed' | 'skipped'; /** The features a skipped case asks for. */ needs?: string[] };
export type SuiteResult = Result & { contract: string; follower: string; outcomes: Outcome[] };
export type RunOptions = {
  contractDir: string;
  followerDir: string;
  /** Package folders to resolve the contracts a contract follows; the contract's own root is always searched. */
  roots?: string[];
  /** A folder the cases may write under; a fresh temporary folder when absent. It is emptied afterwards. */
  tmp?: string;
  /** The targets this run can create; default HERE. The first is passed to cases as `env.target`. */
  targets?: string[];
  timeoutMs?: number;
};

type Contract = { id: string; dir: string; suite?: string; bases: Contract[] };

/** A contract and the contracts it follows (its base, or a bundle's members), read from the headers. */
export function contractOf(dir: string, roots: readonly string[], seen: readonly string[] = []): Contract {
  const subject = subjectOf(dir);
  if (seen.includes(subject.id)) throw new Error(`the contracts ${[...seen, subject.id].join(' -> ')} follow each other in a cycle`);
  const suite = subject.header.standard?.suite;
  const bases: Contract[] = [];
  for (const f of followsOf(subject.header)) {
    if (f.id === subject.id) continue;
    const at = findPackage(f.id, [dirname(dir), ...roots]);
    if (!at) continue;
    const head = subjectOf(at).header;
    if (head.standard?.suite) bases.push(contractOf(at, roots, [...seen, subject.id]));
  }
  return { id: subject.id, dir: subject.dir, ...(typeof suite === 'string' ? { suite } : {}), bases };
}

export const relationOf = (c: Contract): 'contract' | 'extension' | 'bundle' =>
  c.bases.length === 0 ? 'contract' : c.bases.length === 1 ? 'extension' : 'bundle';

async function casesIn(c: Contract): Promise<Case[]> {
  if (!c.suite) return [];
  const mod = await freshImport(join(c.dir, c.suite));
  if (!Array.isArray(mod.cases)) throw new Error(`${c.id}/${c.suite} exports no cases (an older suite shape)`);
  return mod.cases as Case[];
}

/** The cases a follower of `c` runs through one adapter: an extension's base cases first, then its own. */
async function chainCases(c: Contract): Promise<{ contract: string; case: Case }[]> {
  const own = (await casesIn(c)).map((k) => ({ contract: c.id, case: k }));
  return relationOf(c) === 'extension' ? [...(await chainCases(c.bases[0])), ...own] : own;
}

function adapterFile(followerDir: string, contractId: string): string | undefined {
  return ADAPTER_EXT.map((ext) => join(followerDir, 'conformance', `${contractId}.adapter${ext}`)).find((f) => existsSync(f));
}

const targetOk = (runsOn: readonly string[], targets: readonly string[]) =>
  runsOn.some((t) => t === 'any' || targets.includes(t) || targets.includes(t.split('/')[0]));

async function within<T>(ms: number, what: string, work: () => T | Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} seconds`)), ms); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).split('\n')[0];
/** A dot would make `…refused.key` look like a file of keys, which stores refuse to serve. */
const safe = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_');

/** Runs the suite of the contract at `contractDir` on the follower at `followerDir`. */
export async function runSuite(opts: RunOptions): Promise<SuiteResult> {
  const roots = (opts.roots ?? []).map((r) => resolve(r));
  const contract = contractOf(resolve(opts.contractDir), roots);
  const follower = subjectOf(resolve(opts.followerDir));
  const targets = opts.targets ?? HERE;
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const own = !opts.tmp;
  const base = opts.tmp ? resolve(opts.tmp) : mkdtempSync(join(tmpdir(), 'std-contract-'));
  const result: SuiteResult = { protocol: 1, contract: contract.id, follower: follower.id, cases: { run: 0, passed: 0, skipped: 0 }, findings: [], outcomes: [] };
  const notes: string[] = [];
  let n = 0;
  const envFor = (id: string): Env => {
    const tmp = join(base, `${++n}-${safe(id)}`);
    mkdirSync(tmp, { recursive: true });
    return { tmp, target: targets[0] === 'any' ? targets[1] ?? 'any' : targets[0] };
  };
  const loadAdapter = async (contractId: string): Promise<{ adapter?: Adapter; file: string; note?: string }> => {
    const file = adapterFile(follower.dir, contractId);
    const rel = `conformance/${contractId}.adapter.ts`;
    if (!file) return { file: rel, note: `${contractId}: not judged: no adapter (${rel})` };
    const adapter = (await freshImport(file)) as Adapter;
    if (typeof adapter.create !== 'function') return { file: rel, note: `${contractId}: not judged: ${rel} exports no create` };
    const runsOn = adapter.runsOn ?? ['any'];
    if (!targetOk(runsOn, targets)) return { file: rel, note: `${contractId}: not judged here: needs ${runsOn.join(' or ')}` };
    return { adapter, file: file.slice(follower.dir.length + 1) };
  };
  const record = (contractId: string, k: Case, file: string, error?: unknown) => {
    result.cases.run++;
    if (error === undefined) {
      result.cases.passed++;
      result.outcomes.push({ id: k.id, norm: k.norm, contract: contractId, status: 'passed' });
      return;
    }
    const finding: Finding = { norm: k.norm, file, expected: k.expects, found: message(error), band: k.band ?? 'missing', key: k.id };
    result.findings.push(finding);
    result.outcomes.push({ id: k.id, norm: k.norm, contract: contractId, status: 'failed' });
  };
  const skip = (contractId: string, k: Case) => {
    result.cases.skipped++;
    result.outcomes.push({ id: k.id, norm: k.norm, contract: contractId, status: 'skipped', needs: [k.needs ?? []].flat() });
  };
  /** Runs `c`'s chain of cases through the follower's adapter of `c`. */
  const runChain = async (c: Contract) => {
    const { adapter, file, note } = await loadAdapter(c.id);
    if (!adapter) return void notes.push(note!);
    for (const { contract: from, case: k } of await chainCases(c)) {
      if ([k.needs ?? []].flat().some((f) => !(adapter.features ?? []).includes(f))) { skip(from, k); continue; }
      const env = envFor(k.id);
      let made: Created | undefined;
      try {
        made = await within(timeoutMs, `${k.id}: create`, () => adapter.create(env));
        await within(timeoutMs, k.id, () => k.run(made!.subject, env));
        record(from, k, file);
      } catch (e) {
        record(from, k, file, e);
      } finally {
        try { await made?.dispose?.(); } catch { /* a failed dispose does not change the verdict of the case */ }
        rmSync(env.tmp, { recursive: true, force: true });
      }
    }
  };
  try {
    if (relationOf(contract) === 'bundle') {
      for (const member of contract.bases) await runChain(member);
      const cross = await casesIn(contract);
      if (cross.length) {
        const adapters = await Promise.all(contract.bases.map(async (m) => ({ id: m.id, ...(await loadAdapter(m.id)) })));
        const missing = adapters.filter((a) => !a.adapter);
        if (missing.length) notes.push(`${contract.id}: its own cases not judged: ${missing.map((a) => a.id).join(', ')} not judged`);
        else {
          for (const k of cross) {
            const env = envFor(k.id);
            const made: { id: string; made: Created }[] = [];
            try {
              for (const a of adapters) made.push({ id: a.id, made: await within(timeoutMs, `${k.id}: create ${a.id}`, () => a.adapter!.create(env)) });
              await within(timeoutMs, k.id, () => k.run(Object.fromEntries(made.map((m) => [m.id, m.made.subject])), env));
              record(contract.id, k, 'conformance');
            } catch (e) {
              record(contract.id, k, 'conformance', e);
            } finally {
              for (const m of made) try { await m.made.dispose?.(); } catch { /* as above */ }
              rmSync(env.tmp, { recursive: true, force: true });
            }
          }
        }
      }
    } else await runChain(contract);
  } finally {
    if (own) rmSync(base, { recursive: true, force: true });
  }
  if (notes.length) result.note = notes.join('; ');
  return result;
}

if (import.meta.main) {
  const { options, positionals } = helperArgs(process.argv.slice(2));
  if (positionals.length !== 2) {
    console.error('usage: bun runner.ts <contract-folder> <follower-folder> [--roots a,b] [--target t]');
    process.exit(2);
  }
  try {
    const r = await runSuite({
      contractDir: positionals[0], followerDir: positionals[1],
      roots: options.roots ? options.roots.split(',') : [],
      ...(options.target ? { targets: [options.target] } : {}),
    });
    console.log(JSON.stringify(r));
    process.exit(r.findings.length ? 1 : 0);
  } catch (e) {
    console.error(message(e));
    process.exit(2);
  }
}
