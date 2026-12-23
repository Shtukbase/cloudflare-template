// The suite of std-wcag: one case a norm, over what a browser found on the screens of a follower. The browser looks
// once (lib/browser.ts), the cases read the report.
import { LOOKED, normOf } from '../lib/norms.ts';
import { excuses, type Exception, type Found, type Report } from '../lib/screens.ts';

export type Looked = { report: Report; exceptions: Exception[] };
export type WcagCase = { id: string; norm: string; expects: string; run(looked: Looked): void };

const SHOWN = 20;
export const line = (f: Found) => `${f.screen}: ${f.target}: ${f.what} (${f.rule})`;
const fail = (lines: string[], what: string) => {
  if (lines.length) throw new Error([`${what}: ${lines.length}`, ...lines.slice(0, SHOWN), ...(lines.length > SHOWN ? [`and ${lines.length - SHOWN} more`] : [])].join('\n  '));
};
export const left = ({ report, exceptions }: Looked) => report.found.filter((f) => !exceptions.some((e) => excuses(e, f)));

export const cases: WcagCase[] = [
  ...Object.entries(LOOKED).map(([norm, { expects, title }]) => ({
    id: `wcag.${norm.slice(5).toLowerCase()}`, norm, expects,
    run: (looked: Looked) => fail(left(looked).filter((f) => normOf(f) === norm).map(line), title),
  })),
  {
    id: 'wcag.exceptions-used', norm: 'WCAG-R03', expects: 'every exception still excuses something',
    run: ({ report, exceptions }) => fail(exceptions.filter((e) => !report.found.some((f) => excuses(e, f))).map((e) => `${e.screen}: ${e.rule}`), 'Exceptions for what is no longer there'),
  },
  {
    id: 'wcag.looked', norm: 'WCAG-R01', expects: 'there are screens, and no two have the same name',
    run: ({ report: { screens } }) => {
      if (!screens.length) throw new Error('no screen was looked at');
      fail([...new Set(screens.filter((s, i) => screens.indexOf(s) !== i))], 'Screens with the name of another one');
    },
  },
];
