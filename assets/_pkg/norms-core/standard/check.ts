// The check of norms-core as a standard (package format 1, checks.md section 2), built on std-standard's kit. A
// follower is a package that lays norms: rule pages under pages/norms/rules/, principles and defaults beside them. It
// judges the form of those pages, the way the project checks (checks/*.ts) judge a project's norms, but in the
// package's own folder: no clock, no project. By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkMain, enforcerOf, findPackage, NORM_ID, readText, splitPage, walk,
  type Context, type Norm, type Standard, type Subject,
} from '../../std-standard/lib/kit.ts';
import { idOfFile, KINDS, LEVELS, MODES, STATUSES } from '../lib/rule-page.ts';

const ID = 'norms-core';
const FIX = `${ID}/fix-rule`;

export const norms: Record<string, Norm> = {
  'NS-R01': {
    band: 'missing', fix: FIX, title: 'Norm strength is one of the words MUST, SHOULD, MAY',
    expects: 'every rule page has level MUST, SHOULD or MAY; a principle\'s level, when set, is one of them; a default\'s level, when set, is SHOULD',
    because: 'A common short vocabulary of strength is understood by people and models alike.',
    rail: 'Write level: MUST, SHOULD or MAY in every rule page.',
  },
  'NS-R05': {
    band: 'fallbacks', fix: FIX, title: 'A fast norm has a review date',
    expects: 'a norm with shelfLife.class: fast has reviewBy, a date YYYY-MM-DD',
    because: 'A norm about a fast-moving subject goes stale; without a date nobody looks at it again.',
    rail: 'Give every fast norm a reviewBy date.',
  },
  'NS-R07': {
    band: 'missing', fix: FIX, title: 'A norm has an enforcer that exists',
    expects: 'every rule page names enforcers or plannedEnforcer; an enforcer inside a package (.shtukbase/packages/<id>/<path>) exists in that package; mode: enforce has enforcers',
    because: 'A norm without an enforcer lives only in an agent\'s memory; a named enforcer that does not exist stops nothing.',
    rail: 'Name the enforcer of each rule; until there is one, write plannedEnforcer.',
  },
  'NS-R08': {
    band: 'missing', fix: FIX, title: 'A rule page has the form of the rules collection',
    expects: 'every page under pages/norms/rules/ has type: Rule, a ruleId equal to its file name (PREFIX-R01), title, requirement, status (candidate, active, paused, rejected), enforcerKind (gate, sensor, hook, automation, judge, instruction), mode (observe, warn, enforce) and because',
    because: 'The node, the Hub and an agent\'s context read rules by these keys; a page without them is a note, not a rule.',
    rail: 'Lay new rule pages with norms-core/new-rule; fix-rule adds the keys a page lacks with fill: markers.',
  },
  'NS-R09': {
    band: 'fallbacks', title: 'A package\'s rule pages lie in its own folder',
    expects: 'the rule pages of a package lie in pages/norms/rules/<package id>/, so that two packages never write the same page in a project',
    because: 'Rule pages of all installed packages share /norms/rules/ in a project; a page outside its package folder can overwrite another\'s.',
    rail: 'Put the rule pages in pages/norms/rules/<package id>/.',
  },
};

type Page = { rel: string; header: Record<string, any> | undefined };

/** The norm pages of a follower: every .md under pages/norms/{rules,principles,defaults}/. A collection page
 * (pages/norms/rules.md) lies beside its folder, not in it; a folder page (rules/<x>.md beside the folder rules/<x>/)
 * is not a norm either. */
export function normPages(dir: string): Page[] {
  const base = join(dir, 'pages', 'norms');
  return walk(base)
    .filter((rel) => /^(rules|principles|defaults)\/.+\.md$/.test(rel) && !existsSync(join(base, rel.slice(0, -3))))
    .map((rel) => {
      let header: Record<string, any> | undefined;
      try {
        header = splitPage(readText(join(dir, 'pages', 'norms', rel)) ?? '')?.header;
      } catch {
        header = undefined;
      }
      return { rel: `pages/norms/${rel}`, header };
    });
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '');
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : str(v) ? [str(v)] : []);
const isFill = (v: unknown) => str(v).startsWith('fill:');

function judgeNorms(subject: Subject, ctx: Context): void {
  for (const { rel, header } of normPages(subject.dir)) {
    const kind = rel.split('/')[2];
    if (!header) {
      if (kind === 'rules') ctx.find('NS-R08', rel, 'the page has no readable --- header');
      continue;
    }
    const level = str(header.level);
    if (kind === 'defaults') {
      if (level && level !== 'SHOULD') ctx.find('NS-R01', rel, `a default has level "${level}"`, { key: 'level', fix: null });
    } else if (kind === 'principles') {
      if (level && !LEVELS.includes(level as any)) ctx.find('NS-R01', rel, `level "${level}" is not MUST, SHOULD or MAY`, { key: 'level', fix: null });
    } else if (!level) ctx.find('NS-R01', rel, 'no level', { key: 'level' });
    else if (isFill(level)) ctx.find('NS-R01', rel, 'level is still a fill: marker', { key: 'level', fix: null });
    else if (!LEVELS.includes(level as any)) ctx.find('NS-R01', rel, `level "${level}" is not MUST, SHOULD or MAY`, { key: 'level', fix: null });

    const life = header.shelfLife;
    const fast = !!life && typeof life === 'object' && str(life.class) === 'fast';
    const review = header.reviewBy instanceof Date ? header.reviewBy.toISOString().slice(0, 10) : str(header.reviewBy);
    if (fast && !review) ctx.find('NS-R05', rel, 'a fast norm (shelfLife.class: fast) without reviewBy', { key: 'reviewBy' });
    else if (review && !/^\d{4}-\d{2}-\d{2}$/.test(review)) ctx.find('NS-R05', rel, `reviewBy "${review}" is not a date YYYY-MM-DD`, { key: 'reviewBy', fix: null });

    if (kind !== 'rules') continue;
    judgeRule(subject, ctx, rel, header);
  }
}

function judgeRule(subject: Subject, ctx: Context, rel: string, header: Record<string, any>): void {
  const fileId = idOfFile(rel);
  const ruleId = str(header.ruleId);
  if (str(header.type) !== 'Rule') ctx.find('NS-R08', rel, header.type === undefined ? 'no type: Rule' : `type is "${str(header.type)}", not Rule`, { key: 'type', ...(header.type === undefined ? {} : { fix: null }) });
  if (!ruleId) ctx.find('NS-R08', rel, 'no ruleId', { key: 'ruleId', ...(fileId ? {} : { fix: null }) });
  else if (!NORM_ID.test(ruleId)) ctx.find('NS-R08', rel, `ruleId "${ruleId}" is not of the form PREFIX-R01`, { key: 'ruleId', fix: null });
  else if (fileId !== ruleId) ctx.find('NS-R08', rel, `ruleId ${ruleId} differs from the file name`, { key: 'ruleId', fix: null });
  for (const key of ['title', 'requirement', 'because']) {
    if (!str(header[key])) ctx.find('NS-R08', rel, `no ${key}`, { key });
    else if (isFill(header[key])) ctx.find('NS-R08', rel, `${key} is still a fill: marker`, { key, fix: null });
  }
  const words: [string, readonly string[]][] = [['status', STATUSES], ['enforcerKind', KINDS], ['mode', MODES]];
  for (const [key, allowed] of words) {
    const v = str(header[key]);
    if (!v) ctx.find('NS-R08', rel, `no ${key}`, { key });
    else if (isFill(v)) ctx.find('NS-R08', rel, `${key} is still a fill: marker`, { key, fix: null });
    else if (!allowed.includes(v)) ctx.find('NS-R08', rel, `${key} "${v}" is not one of ${allowed.join(', ')}`, { key, fix: null });
  }

  const enforcers = list(header.enforcers);
  if (!enforcers.length && !str(header.plannedEnforcer)) ctx.find('NS-R07', rel, 'no enforcers and no plannedEnforcer', { key: 'enforcers' });
  else if (!enforcers.length && isFill(header.plannedEnforcer)) ctx.find('NS-R07', rel, 'plannedEnforcer is still a fill: marker', { key: 'plannedEnforcer', fix: null });
  if (str(header.mode) === 'enforce' && !enforcers.length) ctx.find('NS-R07', rel, 'mode: enforce, but enforcers is empty', { key: 'enforcers', fix: null });
  for (const e of enforcers) {
    const at = enforcerOf(e);
    if (!at) continue; // the tool itself (shtuk:) or a project path: not judged in a package
    const dir = at.pkg === subject.id ? subject.dir : findPackage(at.pkg, ctx.roots);
    if (!dir) continue; // a package not at hand
    if (!existsSync(join(dir, at.path))) ctx.find('NS-R07', rel, `the enforcer ${e} is not in ${at.pkg}`, { key: 'enforcers', fix: null });
  }

  const folder = rel.split('/')[3];
  if (rel.split('/').length !== 5 || folder !== subject.id) ctx.find('NS-R09', rel, `the page lies outside pages/norms/rules/${subject.id}/`);
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeNorms };

if (import.meta.main) process.exitCode = await checkMain(standard);
