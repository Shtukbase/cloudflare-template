// The features of a contract that nobody has tried. A case with `needs` runs only where a follower names that feature, so a feature
// that no follower names, or a slip in its name (the name of an operation written there), leaves the norm unproven, and every run
// is green. Read from the adapters of the followers in the same folder of packages and from the contract's own tests.
//
//   bun lib/untried.ts <contract-folder>     prints a JSON list: [{ "feature": "…", "cases": ["…"] }]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { contractOf } from './runner.ts';

export type Untried = { feature: string; cases: string[] };

const files = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.includes('node_modules')).map((f) => join(dir, f)) : []);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
const load = (file: string): Promise<Record<string, unknown>> => import(file).catch(() => ({}));

/** What a test of the contract itself names in `features`, or lets through by its `needs`: written there, or taken from a list that the contract exports. */
async function ownFeatures(dir: string, suite: string): Promise<string[]> {
  const lines = [...files(join(dir, 'test')), ...files(join(dir, 'conformance'))].filter((f) => f !== suite)
    .flatMap((f) => readFileSync(f, 'utf8').split('\n')).filter((l) => /features|needs\b/i.test(l) && !/^\s*(?:\/\/|\*|\/\*)/.test(l));
  const written = lines.flatMap((l) => [...l.matchAll(/(['"])([\w-]+)\1/g)].map((m) => m[2]!));
  if (!lines.some((l) => /FEATURES|OPTIONAL|TRAITS|\.features|Object\.keys/.test(l))) return written;
  const src = await Promise.all(files(join(dir, 'src')).map(load));
  return [...written, ...src.flatMap((m) => Object.entries(m)).flatMap(([name, value]) => (/FEATURES|OPTIONAL|TRAITS/.test(name) ? strings(value) : strings((value as { features?: unknown } | null)?.features)))];
}

export async function untried(dir: string): Promise<Untried[]> {
  const contract = contractOf(dir, [dirname(dir)]);
  if (!contract.suite) return [];
  const suite = join(dir, contract.suite), wanted = new Map<string, string[]>();
  const { cases } = (await import(suite)) as { cases?: { id: string; needs?: string | string[] }[] };
  for (const c of cases ?? []) for (const feature of [c.needs ?? []].flat()) wanted.set(feature, [...(wanted.get(feature) ?? []), c.id]);
  if (!wanted.size) return [];
  const adapters = readdirSync(dirname(dir)).map((id) => join(dirname(dir), id, 'conformance', `${contract.id}.adapter.ts`)).filter(existsSync);
  const tried = new Set([...(await ownFeatures(dir, suite)), ...(await Promise.all(adapters.map(load))).flatMap((a) => strings(a.features))]);
  return [...wanted].filter(([feature]) => !tried.has(feature)).map(([feature, ids]) => ({ feature, cases: ids }));
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir || !existsSync(join(dir, 'package.md'))) { console.error('usage: bun lib/untried.ts <contract-folder>'); process.exit(2); }
  console.log(JSON.stringify(await untried(resolve(dir)).catch((e: Error) => { console.error(`${basename(dir)}: ${e.message}`); process.exit(2); })));
  process.exit(0);
}
