// Project facts and the conditions that read them (`when` of a set's includes). A fact is a flat key
// ("stack.language") with a text, a flag or a list for a value. A condition answers true, false, or null
// when a fact it needs is not known (or when it is a question for the owner). Same rules as `package plan`.
import { Fail } from './fail.ts';

export type Facts = Record<string, unknown>;
export type Verdict = { value: boolean | null; why: string[] };

/** "key=value" from the command line: true/false, a,b lists and null are typed, everything else is text. */
export function parseFact(item: string): [string, unknown] {
  const at = item.indexOf('=');
  if (at < 1) throw new Fail(`a fact is written key=value, got "${item}"`);
  const k = item.slice(0, at).trim(), v = item.slice(at + 1).trim();
  if (v === '' || v === 'null' || v === '~') return [k, null];
  if (v === 'true' || v === 'false') return [k, v === 'true'];
  if (v.startsWith('[') || v.includes(',')) return [k, v.replace(/^\[|\]$/g, '').split(',').map((x) => x.trim()).filter(Boolean)];
  return [k, v];
}

const list = (v: unknown): unknown[] => (v == null || v === '' ? [] : Array.isArray(v) ? v : [v]);
const norm = (v: unknown): string => String(v).toLowerCase();
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** The value of a fact: the flat key first, then the nested path. */
export function lookup(facts: Facts, name: string): { known: boolean; value: unknown } {
  if (name in facts) return { known: facts[name] != null, value: facts[name] };
  let cur: unknown = facts;
  for (const part of name.split('.')) {
    if (!isMap(cur) || !(part in cur)) return { known: false, value: null };
    cur = cur[part];
  }
  return { known: cur != null, value: cur };
}

const all = (v: (boolean | null)[]) => (v.includes(false) ? false : v.includes(null) ? null : true);
const any = (v: (boolean | null)[]) => (v.includes(true) ? true : v.includes(null) ? null : false);

export function evalCond(c: unknown, facts: Facts): Verdict {
  if (c == null || (isMap(c) && !Object.keys(c).length)) return { value: true, why: [] };
  if (typeof c === 'string') return { value: null, why: [`a question for the owner: "${c.trim().replace(/\s+/g, ' ')}"`] };
  if (!isMap(c)) return { value: null, why: ['the condition is not understood'] };
  const vals: (boolean | null)[] = [], why: string[] = [];
  for (const [k, v] of Object.entries(c)) {
    if (k === 'scope' && isMap(v)) {
      for (const [axis, want] of Object.entries(v)) {
        const { known, value } = lookup(facts, `scope.${axis}`);
        const wanted = list(want).map(norm);
        if (!known) { vals.push(null); why.push(`scope.${axis} is not known (one of ${wanted.join(', ')} is needed)`); continue; }
        const hit = wanted.filter((w) => list(value).map(norm).includes(w));
        vals.push(hit.length > 0);
        why.push(`scope.${axis} ${hit.length ? 'has' : 'lacks'} ${(hit.length ? hit : wanted).join(', ')}`);
      }
    } else if (k === 'when') {
      const r = evalCond(v, facts);
      vals.push(r.value); why.push(...r.why);
    } else if (k === 'all' || k === 'any') {
      const sub = list(v).map((x) => evalCond(x, facts));
      vals.push((k === 'all' ? all : any)(sub.map((s) => s.value)));
      why.push(...sub.flatMap((s) => s.why));
    } else if (k === 'fact') {
      const { known, value } = lookup(facts, String(v));
      if (!known) { vals.push(null); why.push(`${v} is not known`); }
      else if ('equals' in c) { const ok = norm(value) === norm(c.equals); vals.push(ok); why.push(`${v} ${ok ? '=' : '!='} ${c.equals}`); }
      else if ('contains' in c) { const ok = list(value).map(norm).includes(norm(c.contains)); vals.push(ok); why.push(`${v} ${ok ? 'has' : 'lacks'} ${c.contains}`); }
    }
    // `equals`, `contains` belong to `fact`; `onUnknown` is a behaviour of the caller, not a condition
  }
  return { value: all(vals), why };
}
