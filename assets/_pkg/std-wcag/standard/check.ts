// The check of std-wcag (package format 1, checks.md section 2), built on std-standard's kit. It is quick and starts no
// browser: it asks whether the follower names its screens, whether a test looks at them, and what is let through. What
// is on the screens is judged by conformance/suite.ts in that test. By hand: `bun standard/check.ts <folder>`.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, readText, type Standard } from '../../std-standard/lib/kit.ts';
import { FILE, readExceptions } from '../lib/exceptions.ts';

const SCREENS = 'conformance/wcag.ts';
const APART = /(^|\/)(node_modules|dist|\.[^/]+)\//;

export const standard: Standard = {
  id: 'std-wcag',
  dir: join(import.meta.dir, '..'),
  norms: {
    'WCAG-R01': {
      band: 'missing', title: 'A follower names the screens to look at',
      expects: `${SCREENS} exports by default a function that gives the screens: HTML documents or addresses, each with a name`,
      because: 'Nobody checks "the interface"; a list of screens shows which states were looked at and which were forgotten.',
      rail: 'Give every state a person can meet, the empty, the loading and the broken one too, in the light and in the dark theme.',
    },
    'WCAG-R02': {
      band: 'missing', title: 'A test looks at the screens in a browser',
      expects: 'a test file calls wcagSuite of std-wcag, so the screens are looked at whenever the tests run',
      because: 'Contrast, focus and size exist only in a drawn page; code that looks right breaks with the next change of a colour.',
      rail: 'Keep the test the scaffold writes; do not run the suite by hand once and call it done.',
    },
    'WCAG-R03': {
      band: 'fallbacks', title: 'What is not fixed is written down with a reason',
      expects: `each exception in ${FILE} names a screen, a rule and why it is right there, and still excuses something`,
      because: 'An exception without a reason is a fault that was hidden; a year later nobody dares to remove it.',
      rail: 'Fix it first. Write an exception for what WCAG itself lets through, such as a control that is switched off.',
    },
  },
  judge(subject, ctx) {
    const screens = readText(join(subject.dir, SCREENS));
    if (!screens || !/export\s+default\b/.test(screens)) ctx.find('WCAG-R01', SCREENS, screens ? 'it exports nothing by default' : 'there is no such file', { key: 'default' });
    const tests = [...new Bun.Glob('**/*.test.{ts,tsx}').scanSync({ cwd: subject.dir })].filter((f) => !APART.test(`/${f}`));
    const runs = tests.some((f) => /^\s*wcagSuite\(/m.test(readText(join(subject.dir, f)) ?? ''));
    if (!runs) ctx.find('WCAG-R02', tests[0] ?? 'test', 'no test calls wcagSuite', { key: 'wcagSuite' });
    if (!existsSync(join(subject.dir, FILE))) return;
    for (const [i, found] of readExceptions(subject.dir).problems.entries()) ctx.find('WCAG-R03', FILE, found, { key: `exceptions.${i}` });
  },
};

if (import.meta.main) process.exitCode = await checkMain(standard);
