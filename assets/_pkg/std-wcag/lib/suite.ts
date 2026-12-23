// What the test of a follower calls: `wcagSuite(join(import.meta.dir, '..'))`. It takes the screens from
// conformance/wcag.ts, looks at them once and runs a test a norm. Without a browser or axe-core the tests are skipped,
// and their name says what is missing.
import { beforeAll, describe, test } from 'bun:test';
import { cases, type Looked } from '../conformance/suite.ts';
import { notHere } from './browser.ts';
import { look } from './look.ts';

const TIMEOUT = 300_000;

export function wcagSuite(dir: string) {
  const why = notHere();
  describe.skipIf(Boolean(why))(`WCAG 2.2 AA in a browser${why ? ` (${why})` : ''}`, () => {
    let looked: Looked;
    beforeAll(async () => { looked = await look(dir, { timeout: TIMEOUT }); }, TIMEOUT);
    for (const c of cases) test(`${c.norm}: ${c.expects}`, () => c.run(looked));
  });
}
