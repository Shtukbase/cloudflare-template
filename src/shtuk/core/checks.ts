import { isSpacePath, type Store } from './store.ts';

export type CheckMode = 'observe' | 'warn' | 'enforce';
export type CheckEntry = { pkg: string; id: string; file: string; norm: string; mode: CheckMode };
export type CheckView = Pick<Store, 'get' | 'list'>;
export type ReadMeta = (text: string) => Record<string, unknown>;
type Note = { path: string; message: string };
export type Check = (view: CheckView, changed: string[], readMeta: ReadMeta) => Promise<Note[]>;
export type LoadedCheck = CheckEntry & { run: Check };
type Finding = Note & Pick<CheckEntry, 'pkg' | 'id' | 'norm' | 'mode'>;
export type WriteChecks = { checks: LoadedCheck[]; append: (findings: Finding[]) => Promise<void> };

const bundled = new WeakMap<Store, WriteChecks>();

/** The generated Worker entry attaches its static module map to the Durable Object's store. */
export function attachBundledChecks(store: Store, checks: LoadedCheck[]) {
  if (checks.length) bundled.set(store, { checks, append: (findings) => appendFindings(store, '/.shtukbase/findings.md', findings) });
}

export const checkName = ({ pkg, id }: CheckEntry) => `${pkg}/${id}`;

export function parseChecks(pkg: string, value: unknown): CheckEntry[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error(`${pkg}: checks must be a list`);
  const ids = new Set<string>();
  const checks: CheckEntry[] = [];
  for (const entry of value) {
    const { id, file, norm, mode, needs } = entry ?? {};
    if (typeof id !== 'string' || !/^[\w.-]+$/.test(id) || ids.has(id)
      || typeof file !== 'string' || !isSpacePath(`/${file}`) || typeof norm !== 'string' || !isSpacePath(norm)
      || (mode !== 'observe' && mode !== 'warn' && mode !== 'enforce')
      || (needs !== 'files' && needs !== 'history' && needs !== 'process' && needs !== 'model')) {
      throw new Error(`${pkg}: invalid or duplicate check declaration (${String(id)})`);
    }
    ids.add(id);
    if (needs === 'files') checks.push({ pkg, id, file, norm, mode });
  }
  return checks;
}

export async function runLightChecks(view: CheckView, changed: string[], checks: LoadedCheck[], readMeta: ReadMeta) {
  return Promise.all(checks.map(async ({ run, pkg, id, norm, mode }) => {
    const notes = await run(view, changed, readMeta);
    const findings: Finding[] = notes.map(({ path, message }) => ({ path, message, pkg, id, norm, mode }));
    return { pkg, id, norm, mode, findings };
  }));
}

export const findingLine = ({ path, message }: Note) => `${path}: ${message}`;

export async function appendFindings(store: Pick<Store, 'get' | 'put'>, path: string, findings: Finding[]) {
  const previous = await store.get(path) ?? '---\ntype: Page\ntitle: Findings\n---\n\n';
  const lines = findings.map((f) => `- [${f.mode}] ${f.pkg}/${f.id} (${f.norm}) ${findingLine(f)}`.replace(/[\r\n]+/g, ' '));
  await store.put(path, `${previous}${previous.endsWith('\n') ? '' : '\n'}${lines.join('\n')}\n`);
}

export async function writeChecked(store: Store, config: WriteChecks | undefined, path: string, text: string, readMeta: ReadMeta) {
  config ??= bundled.get(store);
  const findings = config?.checks.length ? (await runLightChecks({
    get: (key) => key === path ? Promise.resolve(text) : isSpacePath(key) ? store.get(key) : Promise.resolve(null),
    async list(prefix) {
      const folder = prefix.endsWith('/') ? prefix : `${prefix}/`;
      if (folder !== '/' && !isSpacePath(folder.slice(0, -1))) return [];
      const paths = (await store.list(folder)).filter(isSpacePath);
      return path.startsWith(folder) && !paths.includes(path) ? [...paths, path].sort() : paths;
    },
  }, [path], config.checks, readMeta)).flatMap((result) => result.findings) : [];

  if (findings.some((f) => f.mode === 'enforce')) throw new Error(findings.map(findingLine).join('\n'));
  await store.put(path, text);
  if (!config || !findings.length) return { path };
  try {
    await config.append(findings);
  } catch (error) {
    // The record is already saved. Report the failure separately so the caller does not retry the write.
    return { path, findings, findingsLogError: String(error) };
  }
  return { path, findings };
}
