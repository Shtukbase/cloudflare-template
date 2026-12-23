// The check of design-components as a standard (package format 1, checks.md section 2), built on std-standard's kit.
// A follower is an HTML component library: components at pages/design/<lib>/components/<level>/<id>/<id>.html and
// <id>.css. Its pages/ folder is read as a small project with the same libraries the project checks use (lib/): every
// component file has a header that parses (DSC-R06), every component it uses exists (DSC-R02), no component uses one
// of a higher level and the uses never go in a circle (DSC-R03), component CSS takes colours only from the tokens
// (DSC-R04). By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, followsOf, type Context, type Norm, type Standard, type Subject } from '../../std-standard/lib/kit.ts';
import { findHeader, kindOf, parseHeader, type Level } from '../lib/header.ts';
import { libraries } from '../lib/health.ts';
import { walk } from '../lib/project.ts';
import * as usesExist from '../checks/uses-exist.ts';
import * as noLevelUp from '../checks/no-level-up.ts';
import * as tokensOnly from '../checks/tokens-only.ts';

const ID = 'design-components';
export const CONVENTION = 'design/conventions/component-library';
export const RANGE = 'design-components@^0.1';

export const norms: Record<string, Norm> = {
  'DSC-R02': {
    band: 'missing', title: 'Every used component exists',
    expects: 'every id a component header lists in uses is a component of the library, of a library it requires, or a component page under pages/design/components/',
    because: 'A use of a component nobody has draws nothing where the component should be.',
    rail: 'Name only components that exist in uses.',
  },
  'DSC-R03': {
    band: 'missing', title: 'A component does not use a component of a higher level',
    expects: 'a component uses only components of its own level or below (primitive < composite < block < page), and the uses never go in a circle',
    because: 'A dependency that points up makes a change of a page ripple into the primitives.',
    rail: 'Move the shared part down a level, or drop the use.',
  },
  'DSC-R04': {
    band: 'missing', title: 'Component CSS has tokens only',
    expects: 'no colour literal (hex, rgb, hsl, oklch, a colour function) in a declaration of component CSS, except in the fallback of a var()',
    because: 'A colour of its own ignores the chosen style and the dark scheme.',
    rail: 'Colour with var(--...) of the token contract.',
  },
  'DSC-R06': {
    band: 'missing', fix: `${ID}/fix-header`, title: 'Every component file has its header',
    expects: 'every component file starts with a header comment that parses: id, title, level, description, uses, parts, states, status, controls, cssProperties',
    because: 'The catalog, the sync and the lenses read a component only through its header; a file without one is invisible.',
    rail: 'Start each component with its header; fix-header lays one from the path with fill: markers.',
  },
  'DSC-R07': {
    band: 'fallbacks', fix: `${ID}/fix-follows`, title: 'A library names design-components as a package',
    expects: `follows names ${RANGE}, not the old page path ${CONVENTION}`,
    because: 'Format 1 reads follows as package ids; the old page path is not judged by the standard\'s check and its hook.',
    rail: `Write follows: [std-package@^1, ${RANGE}].`,
  },
};

/** The component files of a follower without a header that parses, as paths under pages/, and whether the file has
 * no header comment at all (then fix-header lays one). */
export function headerless(pages: string): { file: string; absent: boolean }[] {
  if (!existsSync(pages)) return [];
  const out: { file: string; absent: boolean }[] = [];
  for (const place of libraries(pages)) {
    if (!existsSync(join(pages, place.dir))) continue;
    const files: string[] = [];
    walk(pages, place.dir, files);
    for (const f of files.sort()) {
      if (!kindOf(f)) continue;
      const text = readFileSync(join(pages, f), 'utf8');
      if (!findHeader(text)) out.push({ file: f, absent: true });
      else if (!parseHeader(text, f).header) out.push({ file: f, absent: false });
    }
  }
  return out;
}

/** `<source>: <message>` lines of the project checks, as a file under the follower and the message. */
function split(line: string): { file: string; text: string } {
  const m = /^\/?([^:\s]+?)(?::\d+)?: (.*)$/.exec(line);
  return m ? { file: `pages/${m[1]}`, text: m[2] } : { file: 'pages', text: line };
}

/** The components of the libraries a follower names in `requires`: a small library may stand on a bigger one. */
export function requiredComponents(dir: string, requires: unknown): Map<string, Level> {
  const out = new Map<string, Level>();
  for (const id of requires && typeof requires === 'object' ? Object.keys(requires) : []) {
    const pages = join(dir, '..', id, 'pages'), at = `design/${id}/components`, files: string[] = [];
    if (!existsSync(join(pages, at))) continue;
    walk(pages, at, files);
    for (const f of files.filter((x) => x.endsWith('.html'))) {
      const header = parseHeader(readFileSync(join(pages, f), 'utf8'), f).header;
      if (header) out.set(header.id, header.level);
    }
  }
  return out;
}

function judgeLibrary(subject: Subject, ctx: Context): void {
  const header = subject.header;
  if (Array.isArray(header.follows) && header.follows.includes(CONVENTION) && !followsOf(header).some((f) => f.id === ID)) {
    ctx.find('DSC-R07', 'package.md', `follows names the old page path ${CONVENTION}`, { key: 'follows' });
  }
  const pages = join(subject.dir, 'pages');
  if (!existsSync(join(pages, 'design'))) return;
  for (const { file, absent } of headerless(pages)) {
    if (absent) ctx.find('DSC-R06', `pages/${file}`, 'no header comment');
    else ctx.find('DSC-R06', `pages/${file}`, parseHeader(readFileSync(join(pages, file), 'utf8'), file).problems.join('; '), { fix: null });
  }
  const others = requiredComponents(subject.dir, header.requires);
  for (const [norm, lines] of [['DSC-R02', usesExist.check(pages, others)], ['DSC-R03', noLevelUp.check(pages, others)], ['DSC-R04', tokensOnly.check(pages)]] as const) {
    for (const line of lines) {
      const { file, text } = split(line);
      ctx.find(norm, file, text);
    }
  }
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeLibrary };

if (import.meta.main) process.exitCode = await checkMain(standard);
