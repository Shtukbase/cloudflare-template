// The subject of a layout that is an HTML template: its declaration from the header of package.md, the template and its scripts.
// The adapter of such a package is `export const create = () => ({ subject: layoutOf(join(import.meta.dir, '..')) })`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitPage } from '../../std-standard/lib/kit.ts';
import type { LayoutSubject } from './suite.ts';

export function layoutOf(dir: string): LayoutSubject {
  const contributes = splitPage(readFileSync(join(dir, 'package.md'), 'utf8'))?.header.contributes;
  const entry = (Array.isArray(contributes) ? contributes : []).find((c) => typeof c?.layout === 'string') as Record<string, unknown> | undefined;
  if (!entry) throw new Error('package.md contributes no layout');
  // Format 1 leaves the version out: a declaration with a feature or a region 0.1 did not have is 0.2, as shtuk reads it.
  const old = Array.isArray(entry.regions) ? entry.regions.every((r) => ['tabs', 'panel', 'split'].includes(r)) : true;
  const scripts = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((file) => /\.m?js$/.test(file) && !/(^|\/)(node_modules|test)\//.test(file));
  return {
    declaration: { contract: old && entry.features === undefined ? 1 : 2, ...entry }, template: readFileSync(join(dir, String(entry.layout)), 'utf8'),
    scripts: Object.fromEntries(scripts.map((file) => [file, readFileSync(join(dir, file), 'utf8')])),
  };
}
