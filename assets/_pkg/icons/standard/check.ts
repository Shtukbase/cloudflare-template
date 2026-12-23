// The check of icons as a standard (package format 1, checks.md section 2), built on std-standard's kit. A follower
// is an icon set package: pages/design/<set>/registry.json and the drawings in pages/design/<set>/flat/. Its pages/
// folder is read as a small project with the libraries the project checks use (lib/registry.ts, lib/svg.ts): the set
// and its registry agree (ICN-R05, the health of the convention icon-set) and every drawing is a valid, safe SVG within
// the budget (ICN-R06). By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, followsOf, type Context, type Norm, type Standard, type Subject } from '../../std-standard/lib/kit.ts';
import { checkRegistry, loadSets, setFiles, type IconSet } from '../lib/registry.ts';
import { sanitize, validate } from '../lib/svg.ts';

const ID = 'icons';
export const CONVENTION = 'icons/conventions/icon-set';
export const RANGE = 'icons@^0.2';
/** The byte budget of one drawing (the default of /design/icons.md). */
export const MAX_BYTES = 4096;

export const norms: Record<string, Norm> = {
  'ICN-R05': {
    band: 'missing', fix: `${ID}/fix-registry`, title: 'An icon set and its registry agree',
    expects: 'every drawing in flat/ has a record and every record has its drawing; names are kebab-case and unique, no word (name or alias) belongs to two icons, every record has a description and a use',
    because: 'An agent picks an icon by the registry; a drawing without a record is never found, a record without a drawing shows nothing.',
    rail: 'Keep one record per drawing; fix-registry adds a record for a drawing with fill: markers.',
  },
  'ICN-R06': {
    band: 'missing', fix: `${ID}/fix-svg`, title: 'Every drawing is a valid, safe SVG within the budget',
    expects: `every SVG of the set passes the SVG contract of icons (allowed elements and attributes, no script, no external reference, at most ${MAX_BYTES} bytes)`,
    because: 'An icon is put into every page; a script or an external reference in it runs or leaks wherever it shows.',
    rail: 'Draw with the allowed elements only; fix-svg drops what the contract refuses.',
  },
  'ICN-R07': {
    band: 'fallbacks', fix: `${ID}/fix-follows`, title: 'An icon set names icons as a package',
    expects: `follows names ${RANGE}, not the old page path ${CONVENTION}`,
    because: 'Format 1 reads follows as package ids; the old page path is not judged by the standard\'s check and its hook.',
    rail: `Write follows: [std-package@^1, ${RANGE}].`,
  },
};

/** The sets of a follower, read from its pages/ as a project root. */
export function setsOf(dir: string): { sets: IconSet[]; errors: string[]; pages: string } {
  const pages = join(dir, 'pages');
  return { ...loadSets(pages), pages };
}

export const readUnder = (pages: string) => (p: string) => {
  const abs = join(pages, p.replace(/^\/+/, ''));
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
};

/** Registry findings fix-registry repairs: a drawing without a record, a record without a description or a use. */
export const FIXABLE = / has no record | no description | no use /;

function judgeSets(subject: Subject, ctx: Context): void {
  const header = subject.header;
  if (Array.isArray(header.follows) && header.follows.includes(CONVENTION) && !followsOf(header).some((f) => f.id === ID)) {
    ctx.find('ICN-R07', 'package.md', `follows names the old page path ${CONVENTION}`, { key: 'follows' });
  }
  const { sets, errors, pages } = setsOf(subject.dir);
  for (const e of errors) ctx.find('ICN-R05', `pages/${e.split(':')[0].replace(/^\/+/, '')}`, e, { fix: null });
  const read = readUnder(pages);
  for (const set of sets) {
    const file = `pages${set.path}`;
    const files = setFiles(pages, set);
    for (const f of checkRegistry(set.registry, files, read, set.path)) {
      const text = f.text.replace(/^[^:]*: /, '');
      ctx.find('ICN-R05', file, text, f.level === 'warn' ? { band: 'extra', fix: null } : FIXABLE.test(` ${text} `) ? {} : { fix: null });
    }
    for (const svg of files) {
      const src = read(svg) ?? '';
      const errs = validate(src, MAX_BYTES).filter((x) => x.level === 'error');
      if (!errs.length) continue;
      const repairable = !validate(sanitize(src), MAX_BYTES).some((x) => x.level === 'error');
      ctx.find('ICN-R06', `pages${svg}`, errs.map((x) => x.text).join('; '), repairable ? {} : { fix: null });
    }
  }
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeSets };

if (import.meta.main) process.exitCode = await checkMain(standard);
