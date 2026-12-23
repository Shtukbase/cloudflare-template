// The screens of a follower, looked at: conformance/wcag.ts says which, conformance/wcag.yaml what is let through.
import { join } from 'node:path';
import type { Looked } from '../conformance/suite.ts';
import { lookAt } from './browser.ts';
import { readExceptions } from './exceptions.ts';
import type { Screen } from './screens.ts';

export type Screens = () => Screen[] | Promise<Screen[]>;

export async function look(dir: string, options: { timeout?: number } = {}): Promise<Looked> {
  const { default: screens } = (await import(join(dir, 'conformance/wcag.ts'))) as { default: Screens };
  return { report: await lookAt(await screens(), options), exceptions: readExceptions(dir).list };
}
