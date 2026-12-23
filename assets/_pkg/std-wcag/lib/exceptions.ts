// conformance/wcag.yaml of a follower: what it does not fix and why.
import { join } from 'node:path';
import { readText } from '../../std-standard/lib/kit.ts';
import type { Exception } from './screens.ts';

export const FILE = 'conformance/wcag.yaml';
const KEYS = ['screen', 'rule', 'target', 'because'];
/** Shorter than this is a word, not a reason. */
const REASON = 25;

export function readExceptions(dir: string): { list: Exception[]; problems: string[] } {
  const text = readText(join(dir, FILE));
  if (text === null || text === undefined) return { list: [], problems: [] };
  let kept: unknown;
  try { kept = (Bun.YAML.parse(text) as { exceptions?: unknown } | null)?.exceptions; } catch (error) {
    return { list: [], problems: [`it is not YAML: ${(error as Error).message}`] };
  }
  if (!Array.isArray(kept)) return { list: [], problems: ['it has no list `exceptions`'] };
  const problems: string[] = [];
  const list = kept.filter((e): e is Exception => {
    const at = `the exception ${JSON.stringify(e?.screen ?? '?')}, ${JSON.stringify(e?.rule ?? '?')}`;
    const wrong = !e || typeof e !== 'object' ? 'is not a list of keys'
      : Object.keys(e).find((k) => !KEYS.includes(k)) ? `has a key nobody reads: ${Object.keys(e).find((k) => !KEYS.includes(k))}`
      : typeof e.screen !== 'string' || typeof e.rule !== 'string' ? 'does not name a screen and a rule'
      : e.rule.includes('*') ? 'is for every rule at once'
      : e.screen === '*' && !e.target ? 'is for every screen and every element at once'
      : typeof e.because !== 'string' || e.because.trim().length < REASON ? 'does not say why' : undefined;
    if (wrong) problems.push(`${at} ${wrong}`);
    return !wrong;
  });
  return { list, problems };
}
