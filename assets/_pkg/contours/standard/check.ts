// The check of contours as a standard (package format 1, checks.md section 2), built on std-standard's kit. A
// follower is a package that lays contours: pages `type: Contour` (under a `contours/` folder) with their phase pages
// in the folder beside them. Its pages/ folder is read as a small project: the form of each contour page (CNT-R04)
// and, with the same rules the project checks run, whether each contour is connected (checks/c02_contour.ts) and the
// state of each record the package lays is a phase of its contour (checks/c01_states.ts). The rule about moves
// (c03) reads git history and stays a project check. By hand: `bun standard/check.ts <follower-folder>`.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkMain, type Context, type Norm, type Standard, type Subject } from '../../std-standard/lib/kit.ts';
import { ctx as collectionsCtx } from '../../collections/checks/lib/schemalib.ts';
import { Project, runRule, type Rule } from '../../collections/checks/lib/speclib.ts';
import * as c01 from '../checks/c01_states.ts';
import * as c02 from '../checks/c02_contour.ts';
import { contourPages, headOf } from '../checks/contourlib.ts';

const ID = 'contours';
const FIX = `${ID}/fix-contour`;

export const norms: Record<string, Norm> = {
  'CNT-R01': {
    band: 'missing', title: 'The state of a record is a phase of its contour',
    expects: 'every record the package lays has, in its phase field, a phase of the contour the field names',
    because: 'A state outside the contour drops the record out of every board and every automation that moves it.',
    rail: 'Write a phase of the contour as the state.',
  },
  'CNT-R02': {
    band: 'missing', fix: FIX, title: 'A contour is connected as a whole',
    expects: 'every contour the package lays leads a collection that exists, every phase it names is a page type: Phase in its folder, every phase page is named, the entry is one of its phases and every exit leads to a phase of the same contour',
    because: 'A phase without a page, or an exit into another contour, leaves records in a state nobody can move them out of.',
    rail: 'Keep phases, phase pages and exits in step; fix-contour lays a missing phase page and names an unnamed one.',
  },
  'CNT-R04': {
    band: 'missing', fix: FIX, title: 'A contour page has the form of a contour',
    expects: 'every contour page has title, collection, stageField and a nonempty list phases',
    because: 'The node finds the records of a contour by its collection and their state by its stageField.',
    rail: 'Lay contours with contours/new-contour; fix-contour adds the keys a page lacks.',
  },
};

const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
const fileOf = (record: string) => `pages/${record.replace(/^\/+/, '').replace(/\.md$/, '')}.md`;

/** The contour pages of a follower, as addresses under its pages/ (`/norms/contours/rules`). */
export function contoursOf(dir: string): string[] {
  const pages = join(dir, 'pages');
  return existsSync(pages) ? contourPages(collectionsCtx(new Project(pages))) : [];
}

/** Which holes of c02 fix-contour repairs: a named phase without a page, a phase page that is not named. */
export const FIXABLE_HOLES = new Set(['no-phase', 'unlisted-phase']);

function judgeContours(subject: Subject, ctx: Context): void {
  const pages = join(subject.dir, 'pages');
  if (!existsSync(pages)) return;
  for (const cp of contoursOf(subject.dir)) {
    const h = headOf(pages, `${cp}.md`);
    for (const key of ['title', 'collection', 'stageField', 'phases']) {
      if (blank(h[key])) ctx.find('CNT-R04', fileOf(cp), `no ${key}`, { key, ...(key === 'title' || key === 'stageField' ? {} : { fix: null }) });
    }
  }
  const project = new Project(pages);
  for (const [norm, rule] of [['CNT-R02', c02], ['CNT-R01', c01]] as [string, Rule][]) {
    const res = runRule(rule, project);
    if (res.error) ctx.find(norm, 'pages', res.error, { fix: null });
    for (const hole of res.holes) {
      const fixable = norm === 'CNT-R02' && FIXABLE_HOLES.has(hole.code);
      ctx.find(norm, fileOf(hole.record), `${hole.missing} (${hole.fix})`, { ...(hole.field ? { key: hole.field } : {}), ...(fixable ? {} : { fix: null }) });
    }
  }
}

export const standard: Standard = { id: ID, dir: join(import.meta.dir, '..'), norms, judge: judgeContours };

if (import.meta.main) process.exitCode = await checkMain(standard);
