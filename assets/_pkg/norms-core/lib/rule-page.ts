// The shape of a rule page as norms-core defines it (the collection /norms/rules), shared by the standard's check, its
// fix and its scaffolds: the keys every rule page has, the words they take, and the text of a new page. Nothing here
// reads the clock or the network.
import { NORM_ID } from '../../std-standard/lib/kit.ts';

export const LEVELS = ['MUST', 'SHOULD', 'MAY'] as const;
export const STATUSES = ['candidate', 'active', 'paused', 'rejected'] as const;
export const KINDS = ['gate', 'sensor', 'hook', 'automation', 'judge', 'instruction'] as const;
export const MODES = ['observe', 'warn', 'enforce'] as const;

/** The keys a rule page has, in the order a new page writes them, each with the `fill:` text a fix leaves when the
 * key is absent. `ruleId` and `type` are not markers: the fix knows them. */
export const RULE_KEYS: readonly { key: string; fill: string }[] = [
  { key: 'type', fill: 'Rule' },
  { key: 'ruleId', fill: '' },
  { key: 'title', fill: 'fill: the rule in a few words' },
  { key: 'requirement', fill: 'fill: one checkable sentence: what must hold' },
  { key: 'level', fill: 'fill: MUST, SHOULD or MAY' },
  { key: 'status', fill: 'fill: candidate or active' },
  { key: 'enforcerKind', fill: 'fill: gate, sensor, hook, automation, judge or instruction' },
  { key: 'mode', fill: 'fill: observe, warn or enforce' },
  { key: 'because', fill: 'fill: why the rule exists, in one sentence' },
];

/** A header value as one YAML line: a plain word when it is safe, a JSON string otherwise. */
export const yamlValue = (v: string) => (/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/.test(v) && !/^(true|false|null|yes|no|on|off)$/i.test(v) ? v : JSON.stringify(v));

/** The rule id a page's file name gives (`pages/norms/rules/x/AB-R01.md` -> `AB-R01`), or undefined. */
export function idOfFile(rel: string): string | undefined {
  const m = /([^/]+)\.md$/.exec(rel);
  return m && NORM_ID.test(m[1]) ? m[1] : undefined;
}

export type RuleParams = {
  id: string;
  pkg: string;
  title?: string;
  requirement?: string;
  level?: string;
  status?: string;
  enforcer?: string;
  kind?: string;
  mode?: string;
  because?: string;
  rail?: string;
  sphere?: string;
  body?: string;
};

/** The text of a new rule page. A value the parameters do not give is a `fill:` marker; an enforcer given as a path
 * inside the package (`standard/check.ts`) is written as installed (`.shtukbase/packages/<pkg>/standard/check.ts`);
 * with no enforcer the page names a `plannedEnforcer` to fill. */
export function rulePageText(p: RuleParams): string {
  const fill = (key: string) => RULE_KEYS.find((k) => k.key === key)?.fill ?? `fill: ${key}`;
  const v = (given: string | undefined, key: string) => yamlValue(given?.trim() ? given.trim() : fill(key));
  const enforcer = p.enforcer?.trim()
    ? (p.enforcer.startsWith('.shtukbase/') || p.enforcer.startsWith('shtuk:') || p.enforcer.includes(':') ? p.enforcer : `.shtukbase/packages/${p.pkg}/${p.enforcer.replace(/^\.?\//, '')}`)
    : undefined;
  const lines = [
    '---',
    'type: Rule',
    `ruleId: ${p.id}`,
    `title: ${v(p.title, 'title')}`,
    `requirement: ${v(p.requirement, 'requirement')}`,
    `level: ${v(p.level, 'level')}`,
    'floor: false',
    `status: ${v(p.status, 'status')}`,
    `sphere: ${yamlValue(p.sphere?.trim() || 'packages')}`,
    'appliesTo: [/]',
    enforcer ? `enforcers: [${enforcer}]` : `plannedEnforcer: ${yamlValue('fill: what will enforce the rule: a check, a hook, a sensor or a judge')}`,
    `enforcerKind: ${v(p.kind, 'enforcerKind')}`,
    `mode: ${v(p.mode, 'mode')}`,
    `because: ${v(p.because, 'because')}`,
    `pack: ${p.pkg}`,
    ...(p.rail?.trim() ? [`rail: ${yamlValue(p.rail.trim())}`] : []),
    '---',
    '',
    p.body?.trim() ? p.body.trim() : 'fill: one paragraph: what the rule means in practice, how a break shows, and what repairs it.',
    '',
  ];
  return lines.join('\n');
}
