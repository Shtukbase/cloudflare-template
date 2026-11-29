// X.Y.Z versions and cargo-style ranges: ^ ~ >= > <= < = , `*`, and several of them separated by spaces
// (all must hold). Same behaviour as the Python `package` CLI, which defines the format.
import { Fail } from './fail.ts';

export type V3 = [number, number, number];
export const isVersion = (s: string): boolean => /^\d+\.\d+\.\d+$/.test(s);

export function parseVersion(s: string): V3 {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(s));
  if (!m) throw new Fail(`version "${s}" is not X.Y.Z`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compare(a: string, b: string): number {
  const x = parseVersion(a), y = parseVersion(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const partial = (s: string): V3 => {
  const p = s.split('.').map(Number);
  return [p[0], p[1] ?? 0, p[2] ?? 0];
};
const cmp3 = (a: V3, b: V3): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

export function satisfies(version: string, range: string): boolean {
  const v = parseVersion(version);
  for (const tok of String(range).trim().split(/\s+/)) {
    if (tok === '*') continue;
    const m = /^(\^|~|>=|<=|>|<|=)?(\d+(?:\.\d+){0,2})$/.exec(tok);
    if (!m) throw new Fail(`version range "${range}" is not understood`);
    const op = m[1] ?? '=', n = partial(m[2]);
    const c = cmp3(v, n);
    let ok: boolean;
    if (op === '^') ok = c >= 0 && cmp3(v, n[0] > 0 ? [n[0] + 1, 0, 0] : n[1] > 0 ? [0, n[1] + 1, 0] : [0, 0, n[2] + 1]) < 0;
    else if (op === '~') ok = c >= 0 && cmp3(v, [n[0], n[1] + 1, 0]) < 0;
    else ok = { '>=': c >= 0, '<=': c <= 0, '>': c > 0, '<': c < 0, '=': c === 0 }[op]!;
    if (!ok) return false;
  }
  return true;
}

/** Throws a Fail when the range cannot be read. */
export const checkRange = (range: string): void => void satisfies('0.0.0', range);
