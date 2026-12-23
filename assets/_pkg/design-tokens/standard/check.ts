// The check of design-tokens as a standard (package format 1, checks.md section 2), built on std-standard's kit. A
// follower is a style package: it gives a stylesheet of CSS variables, as a `contributes` entry `{style: <file>}`, or
// as tokens in the W3C DTCG format at pages/design/<style>/tokens.json (and tokens.dark.json) built into tokens.css.
// Each stylesheet is judged against the token contract v1 (pages/design/contract.json of this package, the same
// lib/contract.ts the project checks use); each set of tokens by the format and by whether its CSS is built from it.
// By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, followsOf, type Context, type Norm, type Standard, type Subject } from '../../std-standard/lib/kit.ts';
import { checkCss, fallbacks, readContract } from '../lib/contract.ts';
import { build, styleConfig, validate } from '../lib/tokenslib.ts';

const ID = 'design-tokens';
/** The old way a style named the convention it follows. */
export const CONVENTION = 'design/conventions/style';
export const RANGE = 'design-tokens@^0.2';
const HERE = join(import.meta.dir, '..');

export const norms: Record<string, Norm> = {
  'DTK-R05': {
    band: 'missing', title: 'A style defines every name of the token contract',
    expects: 'the stylesheet of a style sets every required name of the token contract v1 in :root',
    because: 'Components and lenses draw with these names; a name the style leaves out falls back to nothing.',
    rail: 'Set every required name of design/contract.json in :root.',
  },
  'DTK-R06': {
    band: 'missing', title: 'Every colour has a dark value',
    expects: 'the stylesheet has a dark scheme (.dark or [data-theme="dark"]) with every colour of the contract, or the light value uses light-dark()',
    because: 'A colour without a dark value shows light text on a light surface in the dark scheme.',
    rail: 'Give each colour a dark value.',
  },
  'DTK-R07': {
    band: 'missing', title: 'A colour refers only to variables that exist',
    expects: 'every colour of the contract resolves in each scheme: a var(--x) it uses is set',
    because: 'A reference to a variable nobody sets makes the colour transparent, silently.',
    rail: 'Point var() at names the style sets.',
  },
  'DTK-R08': {
    band: 'fallbacks', fix: `${ID}/fix-defaults`, title: 'A style sets the optional names, or takes their defaults on purpose',
    expects: 'the stylesheet sets the optional --sb- extension names of the contract (their defaults apply when it does not)',
    because: 'A style that leaves them out gets the defaults of the contract, which may not fit its look.',
    rail: 'Set the extension names, or write the defaults in with fix-defaults and change them.',
  },
  'DTK-R09': {
    band: 'missing', title: 'Tokens are valid by the DTCG format',
    expects: 'tokens.json and tokens.dark.json of a style are valid by the W3C DTCG format: types, values, references to tokens of the right type, no cycles',
    because: 'Invalid tokens build into no CSS at all.',
    rail: 'Keep tokens valid; the problems name the token.',
  },
  'DTK-R10': {
    band: 'missing', fix: `${ID}/fix-css`, title: 'The CSS of a style is built from its current tokens',
    expects: 'tokens.css beside tokens.json is what the build of design-tokens makes from the tokens now',
    because: 'A stylesheet edited by hand, or not rebuilt after a change of tokens, drifts from the tokens that describe it.',
    rail: 'Edit the tokens and run the build; never edit tokens.css.',
  },
  'DTK-R11': {
    band: 'fallbacks', fix: `${ID}/fix-follows`, title: 'A style names design-tokens as a package',
    expects: `follows names ${RANGE}, not the old page path ${CONVENTION}`,
    because: 'Format 1 reads follows as package ids; the old page path is not judged by the standard\'s check and its hook.',
    rail: `Write follows: [std-package@^1, ${RANGE}].`,
  },
};

/** The token sets of a follower: the folders pages/design/<style>/ that hold a tokens.json. */
export function tokenSets(dir: string): string[] {
  const design = join(dir, 'pages', 'design');
  if (!existsSync(design)) return [];
  return readdirSync(design, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(design, e.name, 'tokens.json')))
    .map((e) => e.name).sort();
}

/** The stylesheets of a follower, as paths in its folder: its `style` contributions, then the CSS of its token sets. */
export function stylesheets(dir: string, header: Record<string, any>): { rel: string; built: boolean }[] {
  const out: { rel: string; built: boolean }[] = [];
  const entries = Array.isArray(header.contributes) ? header.contributes : [];
  for (const e of entries) if (e && typeof e.style === 'string') out.push({ rel: e.style.replace(/^\.\//, ''), built: false });
  for (const set of tokenSets(dir)) out.push({ rel: `pages/design/${set}/tokens.css`, built: true });
  const design = join(dir, 'pages', 'design');
  if (existsSync(design)) {
    for (const e of readdirSync(design, { withFileTypes: true }).filter((x) => x.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = `pages/design/${e.name}/tokens.css`;
      if (existsSync(join(dir, rel)) && !out.some((s) => s.rel === rel)) out.push({ rel, built: false });
    }
  }
  return [...new Map(out.map((s) => [s.rel, s])).values()];
}

function judgeStyle(subject: Subject, ctx: Context): void {
  const header = subject.header;
  if (Array.isArray(header.follows) && header.follows.includes(CONVENTION) && !followsOf(header).some((f) => f.id === ID)) {
    ctx.find('DTK-R11', 'package.md', `follows names the old page path ${CONVENTION}`, { key: 'follows' });
  }
  const contract = readContract(join(HERE, 'pages'));
  const pages = join(subject.dir, 'pages');
  for (const set of tokenSets(subject.dir)) {
    const cfg = styleConfig(set);
    const { problems } = validate(pages, cfg);
    for (const p of problems) ctx.find('DTK-R09', `pages/${cfg.source}`, p);
    if (problems.length) continue;
    const want = build(pages, cfg).text;
    const have = existsSync(join(pages, cfg.out)) ? readFileSync(join(pages, cfg.out), 'utf8') : null;
    if (have !== want) ctx.find('DTK-R10', `pages/${cfg.out}`, have === null ? 'tokens.css is not built' : 'tokens.css differs from the build of the tokens');
  }
  for (const { rel, built } of stylesheets(subject.dir, header)) {
    const file = join(subject.dir, rel);
    if (!existsSync(file)) {
      if (!built) ctx.find('DTK-R05', rel, 'the stylesheet a style contribution names is not in the folder', { fix: null });
      continue;
    }
    const css = readFileSync(file, 'utf8');
    for (const line of checkCss(css, '', contract)) {
      const text = line.replace(/^: /, '');
      const norm = /refers to a variable/.test(text) ? 'DTK-R07' : /dark/.test(text) ? 'DTK-R06' : 'DTK-R05';
      ctx.find(norm, rel, text);
    }
    const left = fallbacks(css, contract);
    if (left.length) ctx.find('DTK-R08', rel, `${left.length} optional names left out; the defaults of the contract apply`, built ? { fix: null } : {});
  }
}

export const standard: Standard = { id: ID, dir: HERE, norms, judge: judgeStyle };

if (import.meta.main) process.exitCode = await checkMain(standard);
