// The kit every standard carries (package format 1, `std-standard`). The checks, fixes, scaffolds, doctors and hooks
// of every standard import this one file, so that each speaks the check protocol the same way
// (shtuks/projects/shtukbase-standard/specs/package-format-v1/checks.md, sections 2 and 5), names its fixes the same
// way (a finding a script can repair carries `fix: "<package>/<action>"` and its `found` ends with
// ` [fix: <package>/<action>]`), and keeps the fix protocol: `[--apply] [path]...`, a dry run without --apply, nothing
// printed when there is nothing to do, a second run that changes nothing.
//
// Nothing here reads the network or a clock, and every list is sorted, so the same files give the same answer.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

export type Band = 'missing' | 'fallbacks' | 'extra';
export type Level = 'free' | 'check' | 'strict';
export type Header = Record<string, any>;
export type Finding = { norm: string; file: string; expected: string; found: string; band: Band; key?: string; line?: number; fix?: string };
export type Cases = { run: number; passed: number; skipped: number };
/** The output object of a check (checks.md section 2). `note` is set when the pair was not judged. */
export type Result = { protocol: 1; cases: Cases; findings: Finding[]; note?: string };
export type Subject = { id: string; version: string; dir: string; header: Header };
/** The input object of a check (checks.md section 2). `base` is the git ref the version-bump norm compares to. */
export type Request = {
  protocol: 1;
  standard: { id: string; version: string; dir: string };
  package: Subject | null;
  level: Level;
  project: string | null;
  roots: string[];
  tmp: string;
  base?: string | null;
};

/** One norm a check reports: its band, the sentence a finding gives as `expected`, the fix that repairs it. The
 * rest is the text of the rule page the scaffold and `fix-kit` lay for it. */
export type Norm = {
  band: Band;
  expects: string;
  fix?: string;
  floor?: boolean;
  title?: string;
  because?: string;
  rail?: string;
};

/** A standard as its check declares it: the id of the standard package, its folder, every norm the check reports,
 * and the function that judges one follower. The judge reports through `ctx.find`, never prints, never exits. */
export type Standard = {
  id: string;
  dir: string;
  norms: Record<string, Norm>;
  judge(subject: Subject, ctx: Context): void | Promise<void>;
};

/** The marker at the end of a finding line that a fix repairs (`apps/shtuk/src/fixes.ts`, FIX_MARK). */
export const fixMark = (fix: string) => ` [fix: ${fix}]`;
export const FIX = /^([a-z0-9][a-z0-9_-]*)\/([a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)*)$/;
export const ID = /^[a-z0-9][a-z0-9-]*$/;
export const NORM_ID = /^[A-Z][A-Z0-9]*-[A-Z]\d{2,3}$/;

/** What a judge reports through: findings filled from the norm's declaration, and norms it could not judge. */
export class Context {
  readonly findings: Finding[] = [];
  readonly skipped = new Set<string>();
  /** Why a part was not judged ("not judged here: needs browser"); the result's `note`. */
  readonly notes: string[] = [];
  constructor(readonly standard: Standard, readonly roots: string[], readonly level: Level, readonly tmp: string,
    readonly base: string | null = null) {}

  /** A finding of `norm` about `file` (relative to the follower). The band and fix come from the norm unless given;
   * `fix: null` drops the norm's fix for a break the fix cannot repair. */
  find(norm: string, file: string, found: string, more: { key?: string; line?: number; band?: Band; fix?: string | null } = {}): void {
    const def = this.standard.norms[norm];
    if (!def) throw new Error(`${this.standard.id}: the norm ${norm} is not declared`);
    const fix = more.fix === null ? undefined : more.fix ?? def.fix;
    this.findings.push({
      norm, file, expected: def.expects, found: fix ? `${found}${fixMark(fix)}` : found, band: more.band ?? def.band,
      ...(more.key !== undefined ? { key: more.key } : {}), ...(more.line !== undefined ? { line: more.line } : {}),
      ...(fix ? { fix } : {}),
    });
  }

  /** The norm was not judged (it needs what the request does not give, such as a git base). */
  skip(norm: string): void {
    this.skipped.add(norm);
  }
}

/** The band of a pair from its findings (checks.md section 5): `extra` never changes it. */
export function bandOf(findings: readonly Finding[]): 'full' | 'fallbacks' | 'missing' {
  if (findings.some((f) => f.band === 'missing')) return 'missing';
  return findings.some((f) => f.band === 'fallbacks') ? 'fallbacks' : 'full';
}

/** Whether a finding is an `error` at a level (checks.md section 5): `missing` at `strict`, or a floor norm. */
export const isError = (std: Pick<Standard, 'norms'>, level: Level, f: Finding) =>
  Boolean(std.norms[f.norm]?.floor) || (level === 'strict' && f.band === 'missing');

/** Judges one follower in this process and returns the result object of the protocol. */
export async function judge(std: Standard, subject: Subject, opts: { roots?: string[]; level?: Level; tmp?: string; base?: string | null } = {}): Promise<Result> {
  const ctx = new Context(std, opts.roots ?? [dirname(subject.dir)], opts.level ?? levelOf(std.dir), opts.tmp ?? subject.dir, opts.base ?? null);
  await std.judge(subject, ctx);
  const norms = Object.keys(std.norms);
  const failed = new Set(ctx.findings.map((f) => f.norm));
  const run = norms.filter((n) => !ctx.skipped.has(n));
  return {
    protocol: 1,
    cases: { run: run.length, passed: run.filter((n) => !failed.has(n)).length, skipped: norms.length - run.length },
    findings: ctx.findings,
    ...(ctx.notes.length ? { note: ctx.notes.join('; ') } : {}),
  };
}

/** Judges a package folder: reads its header, then `judge`. */
export async function judgeFolder(std: Standard, dir: string, opts: { roots?: string[]; level?: Level; base?: string | null } = {}): Promise<Result> {
  return judge(std, subjectOf(dir), opts);
}

// ---- the header -------------------------------------------------------------------------------------------------

/** The header and body of a package.md (or any page): the YAML between the first two `---` lines. */
export function splitPage(text: string): { header: Header; head: string; body: string } | undefined {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text.replace(/^﻿/, ''));
  if (!m) return undefined;
  const parsed = (Bun as any).YAML.parse(m[1]);
  return { header: parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}, head: m[1], body: text.slice(m[0].length) };
}

/** A follower read from its folder: a package (`package.md`), or else a project whose head is `index.md` (a
 * standard of a project's code is followed by the project head), or else an application by its manifest:
 * `build.yaml` (std-app; its id and version are `package.id` and `package.version`) or `app.json` (std-saf; its
 * version is `version`). A folder without a readable header is reported by the caller. */
export function subjectOf(dir: string): Subject {
  const at = resolve(dir);
  const page = splitPage(readText(join(at, 'package.md')) ?? '') ?? splitPage(readText(join(at, 'index.md')) ?? '');
  if (page) return { id: String(page.header.id ?? basename(at)), version: String(page.header.version ?? '0.0.0'), dir: at, header: page.header };
  const manifest = appManifest(at);
  if (!manifest) throw new Error(`${at}: no package.md or index.md with a --- header, and no build.yaml or app.json`);
  const pkg = manifest.package && typeof manifest.package === 'object' ? manifest.package : {};
  return { id: String(pkg.id ?? basename(at)), version: String(pkg.version ?? manifest.version ?? '0.0.0'), dir: at, header: manifest };
}

/** The parsed manifest of an application folder, `build.yaml` or else `app.json`, when it is a map. */
export function appManifest(dir: string): Header | undefined {
  const text = readText(join(dir, 'build.yaml')) ?? readText(join(dir, 'app.json'));
  if (text === undefined) return undefined;
  try {
    const parsed = (Bun as any).YAML.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** The level a standard sets for itself (`standard.level`), `check` when it says none. */
export function levelOf(stdDir: string): Level {
  try {
    const level = subjectOf(stdDir).header.standard?.level;
    return level === 'free' || level === 'strict' ? level : 'check';
  } catch {
    return 'check';
  }
}

/** The standards a header follows: `id@range` entries; older page paths are left out. */
export function followsOf(header: Header): { id: string; range: string }[] {
  const list = Array.isArray(header.follows) ? header.follows : typeof header.follows === 'string' ? [header.follows] : [];
  return list.flatMap((x: unknown) => {
    const m = /^([a-z0-9][a-z0-9-]*)@(\S+)$/.exec(String(x).trim());
    return m ? [{ id: m[1], range: m[2] }] : [];
  });
}

export const follows = (header: Header, id: string) => followsOf(header).some((f) => f.id === id);

/** The folder of package `id` in the first root that has it. */
export function findPackage(id: string, roots: readonly string[]): string | undefined {
  for (const root of roots) {
    const dir = join(root, id);
    if (existsSync(join(dir, 'package.md'))) return dir;
  }
  return undefined;
}

/** The package folders of a root, sorted by id. */
export function packagesIn(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(root, e.name, 'package.md')))
    .map((e) => join(root, e.name)).sort();
}

// ---- files ------------------------------------------------------------------------------------------------------

const SKIP = new Set(['node_modules', '.git', 'dist', 'target', '.shtukbase', '.cache', '.golden']);

export function readText(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

/** Every file under `dir`, as paths relative to it, sorted; build and dependency folders are left out. */
export function walk(dir: string, under = ''): string[] {
  const at = join(dir, under);
  if (!existsSync(at) || !statSync(at).isDirectory()) return [];
  return readdirSync(at, { withFileTypes: true })
    .filter((e) => !SKIP.has(e.name))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((e) => {
      const rel = under ? `${under}/${e.name}` : e.name;
      return e.isDirectory() ? walk(dir, rel) : e.isFile() ? [rel] : [];
    });
}

export const CODE = /\.(?:[cm]?[jt]sx?)$/;

/** The header comment of an action file (`/* --- ... --- *\/` or `# ---` lines), as a map; empty when it has none. */
export function actionHeader(source: string): Header {
  const text = source.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/^#![^\n]*\n/, '').trimStart();
  let yaml: string | undefined;
  const block = /^\/\*[ \t]*\n---[ \t]*\n([\s\S]*?)\n---[ \t]*\n[ \t]*\*\//.exec(text);
  if (block) yaml = block[1];
  else if (/^#[ \t]*---[ \t]*\n/.test(text)) {
    const lines: string[] = [];
    for (const line of text.split('\n').slice(1)) {
      if (line.trimEnd() === '# ---') break;
      lines.push(line.replace(/^# ?/, ''));
    }
    yaml = lines.join('\n');
  }
  if (!yaml) return {};
  try {
    const parsed = (Bun as any).YAML.parse(yaml);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** The actions of a package: the files of `actions/` with a header, and the entries of the `actions:` list. */
export function actionsOf(dir: string, header: Header): { name: string; run: string; helper?: string }[] {
  const out: { name: string; run: string; helper?: string }[] = [];
  for (const rel of walk(dir, 'actions').filter((f) => CODE.test(f) || f.endsWith('.py') || f.endsWith('.sh'))) {
    const h = actionHeader(readText(join(dir, rel)) ?? '');
    if (h.name) out.push({ name: String(h.name), run: rel, ...(h.helper ? { helper: String(h.helper) } : {}) });
  }
  for (const a of Array.isArray(header.actions) ? header.actions : []) {
    if (a && typeof a === 'object' && a.name && a.run && !out.some((o) => o.name === a.name))
      out.push({ name: String(a.name), run: String(a.run), ...(a.helper ? { helper: String(a.helper) } : {}) });
  }
  return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** The file that runs a fix `<package>/<action>`, looked up in `self` (the standard's own folder) and the roots;
 * undefined when the package or the action is not at hand, or the action is not of class `fix`. */
export function resolveFix(fix: string, roots: readonly string[], self?: { id: string; dir: string }): string | undefined {
  const m = FIX.exec(fix);
  if (!m) return undefined;
  const dir = self && self.id === m[1] ? self.dir : findPackage(m[1], roots);
  if (!dir) return undefined;
  const header = splitPage(readText(join(dir, 'package.md')) ?? '')?.header ?? {};
  const action = actionsOf(dir, header).find((a) => a.name === m[2]);
  return action && action.helper === 'fix' ? join(dir, action.run) : undefined;
}

/** `fill:` markers left in a folder: in pages and data a value or line that starts `fill: ` (or a sentence that does), in
 * code a comment line `// fill: `. A line inside a multi-line template literal is text a scaffold writes, not a marker of
 * the scaffold itself; `fill: true` is a value, not a marker. Each as `file:line`. */
export function fillMarkers(dir: string, files: readonly string[] = walk(dir)): string[] {
  const out: string[] = [];
  for (const rel of files) {
    const text = readText(join(dir, rel));
    if (text === undefined || text.includes('\0')) continue;
    const code = CODE.test(rel);
    const marker = code ? /^\s*\/\/ fill: / : /(?:^|["'`]|:\s|\|\s|\.\s)fill: (?!(?:true|false)\b)/;
    let inTemplate = false;
    text.split('\n').forEach((line, i) => {
      const generated = inTemplate;
      if (code && (line.match(/(?<!\\)`/g) ?? []).length % 2) inTemplate = !inTemplate;
      if (!generated && marker.test(line)) out.push(`${rel}:${i + 1}`);
    });
  }
  return out;
}

// ---- rule pages ---------------------------------------------------------------------------------------------------

const quote = (s: string) => JSON.stringify(s);

/** The rule page of one norm (norms-core's shape), laid at `pages/norms/rules/<pkg>/<ruleId>.md`. `enforcer` is a
 * path inside the package; the page names it as installed, `.shtukbase/packages/<pkg>/<path>`. A text the norm does
 * not give is a `fill:` marker. */
export function rulePage(pkg: string, ruleId: string, norm: Norm, o: { enforcer: string; kind?: 'gate' | 'judge' | 'hook' | 'sensor'; sphere?: string; body?: string }): string {
  const title = norm.title ?? norm.expects.charAt(0).toUpperCase() + norm.expects.slice(1).replace(/[.;:]?$/, '');
  const fix = norm.fix ? ` \`${norm.fix}\` repairs it: run it in the follower's folder, a dry run first, then with --apply.` : '';
  const how = (o.kind ?? 'gate') === 'judge'
    ? `A script cannot see it: a judge reads \`${o.enforcer}\` and answers "holds" or "violated" with the reason.`
    : `The check reports a break as a finding with the band \`${norm.band}\`.${fix}`;
  return `---
type: Rule
ruleId: ${ruleId}
title: ${quote(title)}
requirement: ${quote(norm.expects.charAt(0).toUpperCase() + norm.expects.slice(1).replace(/\.?$/, '.'))}
level: ${norm.band === 'missing' ? 'MUST' : 'SHOULD'}
floor: ${norm.floor ? 'true' : 'false'}
status: candidate
sphere: ${o.sphere ?? 'packages'}
appliesTo: [/]
enforcers: [.shtukbase/packages/${pkg}/${o.enforcer}]
enforcerKind: ${o.kind ?? 'gate'}
mode: warn
because: ${quote(norm.because ?? 'fill: why a follower must keep this norm')}
pack: ${pkg}
rail: ${quote(norm.rail ?? 'fill: one line for whoever writes a follower')}
---

${o.body ?? `${norm.expects.charAt(0).toUpperCase() + norm.expects.slice(1).replace(/\.?$/, '.')} ${how}`}
`;
}

/** The package and path an enforcer of a rule page names: `.shtukbase/packages/<pkg>/<path>` or `<pkg>:<path>`. */
export function enforcerOf(entry: string): { pkg: string; path: string } | undefined {
  const m = /^\/?\.shtukbase\/packages\/([a-z0-9][a-z0-9-]*)\/(.+)$/.exec(entry) ?? /^([a-z0-9][a-z0-9-]*):(?!\/\/)(.+)$/.exec(entry);
  return m && m[1] !== 'shtuk' ? { pkg: m[1], path: m[2] } : undefined;
}

// ---- the header, edited line by line -------------------------------------------------------------------------------

/** The line after the value that starts at `lines[at]`: its indented and `-` lines and a closing bracket, with the
 * comments and blank lines between them. Those that only lead to the next key are not part of it. */
function valueEnd(lines: readonly string[], at: number): number {
  let end = at + 1;
  for (let i = at + 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l === '' || l.startsWith('#')) continue;
    if (!/^[ \t\-\]}]/.test(lines[i])) break;
    end = i + 1;
  }
  return end;
}

/** The keys of a header: none for one that is not a map, undefined for one that is not YAML. */
function headerKeys(head: string): Header | undefined {
  try {
    const parsed = (Bun as any).YAML.parse(head);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return undefined;
  }
}

/** Sets a top-level header key to a one-line value, or adds the line before the closing `---` (or after the value of
 * `after`). The rest of the file is left as it was. A key already set to the same line is left alone. A header that is
 * YAML stays so: when the edited one would not read with the other keys as they were and the key as `value` says, the
 * text is returned as it was, so a caller that must change it looks at what came back. */
export function setHeaderLine(text: string, key: string, value: string, after?: string): string {
  const m = /^(\uFEFF?---\r?\n)([\s\S]*?\r?\n)(---[ \t]*(?:\r?\n|$))/.exec(text);
  if (!m) {
    const mark = text.startsWith('\uFEFF') ? '\uFEFF' : '';
    return `${mark}---\n${key}: ${value}\n---\n\n${text.slice(mark.length)}`;
  }
  const lines = m[2].split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const line = `${key}: ${value}`;
  const at = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (at >= 0) {
    if (lines[at] === line) return text;
    lines.splice(at, valueEnd(lines, at) - at, line);
  } else {
    const anchor = after ? lines.findIndex((l) => l.startsWith(`${after}:`)) : -1;
    if (anchor >= 0) lines.splice(valueEnd(lines, anchor), 0, line);
    else lines.push(line);
  }
  const head = `${lines.join('\n')}\n`;
  const before = headerKeys(m[2]);
  if (before) {
    const now = headerKeys(head), wanted = headerKeys(line);
    if (!now || !wanted || !Bun.deepEquals(now[key], wanted[key]) || Object.keys(before).some((k) => k !== key && !Bun.deepEquals(before[k], now[k]))) return text;
  }
  return `${m[1]}${head}${m[3]}${text.slice(m[0].length)}`;
}

/** The page with `entry` (`<id>@<range>`) in its `follows` list, written on one line; the text as it was when the
 * list already names the id. A page without a header gets one. */
export function withFollow(text: string, entry: string): string {
  const page = splitPage(text);
  const id = entry.split('@')[0];
  const raw = page?.header.follows;
  const list: string[] = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? [raw] : [];
  if (page && followsOf(page.header).some((f) => f.id === id)) return text;
  return setHeaderLine(text, 'follows', `[${[...list, entry].join(', ')}]`);
}

/** Adds lines at the end of the header (before the closing `---`). */
export function appendHeader(text: string, block: string): string {
  const m = /^(---\r?\n[\s\S]*?\r?\n)(---[ \t]*(?:\r?\n|$))/.exec(text);
  if (!m) return text;
  return `${m[1]}${block.endsWith('\n') ? block : `${block}\n`}${m[2]}${text.slice(m[0].length)}`;
}

/** Rewrites one entry of `follows` (a flow or a block list), such as the old page path `design/conventions/style`, as
 * `to` (`design-tokens@^0.2`); drops it instead when the package `to` names is already followed. The same text when
 * the entry is not there. The rest of the file is left as it was. */
export function renameFollows(text: string, from: string, to: string): string {
  const page = splitPage(text);
  if (!page || !Array.isArray(page.header.follows) || !page.header.follows.includes(from)) return text;
  const id = to.split('@')[0];
  const named = followsOf(page.header).some((f) => f.id === id);
  const flow = /^(follows:\s*\[)([^\]\n]*)\]/m.exec(text);
  if (flow) {
    const items = flow[2].split(',').map((s) => s.trim()).filter(Boolean)
      .flatMap((s) => (s.replace(/^["']|["']$/g, '') === from ? (named ? [] : [to]) : [s]));
    return text.replace(flow[0], `${flow[1]}${items.join(', ')}]`);
  }
  const esc = from.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return text.replace(new RegExp(`^(\\s*-\\s*)["']?${esc}["']?[ \\t]*\\r?\\n`, 'm'), (_, lead: string) => (named ? '' : `${lead}${to}\n`));
}

/** The page with the `wanted` sections it lacks added, each where `order` puts it (before the next section of `order`
 * that the page has), with the text `hint` gives; the text as it was when none is missing. */
export function withSections(text: string, order: readonly string[], wanted: readonly string[], hint: (section: string) => string): string {
  const m = /^(---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n)/.exec(text);
  const head = m ? m[1] : '';
  const parts = text.slice(head.length).split(/^(?=## )/m);
  const titleOf = (part: string) => /^## (.+?)\s*$/m.exec(part)?.[1] ?? '';
  let changed = false;
  for (const s of wanted) {
    if (parts.some((p) => titleOf(p) === s)) continue;
    changed = true;
    const block = `## ${s}\n\n${hint(s)}\n\n`;
    const next = parts.findIndex((p) => order.indexOf(titleOf(p)) > order.indexOf(s));
    if (next >= 0) parts.splice(next, 0, block);
    else {
      const last = parts.length - 1;
      parts[last] = parts[last].replace(/\s*$/, parts[last].trim() ? '\n\n' : '\n');
      parts.push(block);
    }
  }
  return changed ? `${head}${parts.join('').replace(/\s*$/, '\n')}` : text;
}

// ---- the fix and scaffold protocols ----------------------------------------------------------------------------------

export type Edit = { path: string; text: string; what: string };

/** Parsed arguments of a helper: `--apply`, `--name value` (or `--name=value`) options, positionals. */
export function helperArgs(argv: readonly string[]): { apply: boolean; options: Record<string, string>; positionals: string[] } {
  const options: Record<string, string> = {}, positionals: string[] = [];
  let apply = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') apply = true;
    else if (a.startsWith('--')) {
      const [key, inline] = a.slice(2).split('=', 2);
      if (inline !== undefined) options[key] = inline;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) options[key] = argv[++i];
      else options[key] = 'true';
    } else positionals.push(a);
  }
  return { apply, options, positionals };
}

/** Writes the edits that change something, under `root`; prints `<path>: would|done: <what>` for each, and nothing
 * when there is nothing to do. Returns how many files it would change or changed. */
export function applyEdits(root: string, edits: readonly Edit[], apply: boolean, print: (line: string) => void = console.log): number {
  const todo = edits.filter((e) => readText(join(root, e.path)) !== e.text);
  for (const e of todo) {
    print(`${e.path}: ${apply ? 'done' : 'would'}: ${e.what}`);
    if (apply) {
      mkdirSync(dirname(join(root, e.path)), { recursive: true });
      writeFileSync(join(root, e.path), e.text, 'utf8');
    }
  }
  if (todo.length && !apply) print('dry run: nothing was written; run again with --apply to write');
  return todo.length;
}

/** Lays files under `root`, never overwriting one that exists; prints what it would or did create, then `next`. */
export function lay(root: string, files: ReadonlyMap<string, string>, apply: boolean, next: string, print: (line: string) => void = console.log): number {
  const todo = [...files].filter(([path]) => !existsSync(join(root, path)));
  for (const [path, text] of todo) {
    print(`${path}: ${apply ? 'done' : 'would'}: create`);
    if (apply) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text, 'utf8');
    }
  }
  if (todo.length) print(apply ? `next: ${next}` : 'dry run: nothing was written; run again with --apply to write');
  return todo.length;
}

// ---- the entry points: check, doctor, hook ---------------------------------------------------------------------------

/** One finding as a line: `<file>[:<line>]: <norm> (<band>) <found>`; the fix marker stays last. */
export const findingLine = (f: Finding, prefix = '') => `${prefix}${f.file}${f.line ? `:${f.line}` : ''}: ${f.norm} (${f.band}) ${f.found}`;

/** The entry point of a check file. With a protocol request on stdin it prints one result object (checks.md
 * section 2) and exits 0 or 1 when it ran, 2 when it did not. By hand, `bun check.ts [folder]... [--level L]
 * [--roots a,b]` judges each folder (default: the working folder) and prints one line per finding and a health line. */
export async function checkMain(std: Standard, argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  // A check that `freshImport` loads (std-standard judging itself imports its own check) sees `import.meta.main`
  // true again; it must not run a second time inside the first.
  if (importing > 0) return Number(process.exitCode ?? 0);
  try {
    const { options, positionals } = helperArgs(argv);
    const piped = !positionals.length && !Object.keys(options).length && !process.stdin.isTTY ? await Bun.stdin.text() : '';
    if (piped.trim()) {
      const request = JSON.parse(piped) as Request;
      if (request.protocol !== 1) throw new Error(`unknown protocol ${String(request.protocol)}`);
      if (!request.package && !request.project) throw new Error(`${std.id} judges a package or a project; the request names neither`);
      const subject = request.package ? (request.package.header ? request.package : subjectOf(request.package.dir)) : subjectOf(request.project as string);
      const result = await judge(std, subject, { roots: request.roots, level: request.level, tmp: request.tmp, base: request.base ?? null });
      console.log(JSON.stringify(result));
      return result.findings.some((f) => isError(std, request.level, f)) ? 1 : 0;
    }
    const level = (options.level as Level | undefined) ?? levelOf(std.dir);
    const dirs = positionals.length ? positionals.map((p) => resolve(p)) : [process.cwd()];
    let errors = 0;
    for (const dir of dirs) {
      const roots = options.roots ? options.roots.split(',').map((r) => resolve(r)) : [dirname(dir), dirname(std.dir)];
      const result = await judgeFolder(std, dir, { roots, level, base: options.base ?? null });
      const prefix = dirs.length > 1 || dir !== process.cwd() ? `${relative(process.cwd(), dir) || '.'}/` : '';
      for (const f of result.findings) console.log(findingLine(f, prefix));
      if (result.note) console.log(`note ${std.id}/${subjectOf(dir).id}: ${result.note}`);
      console.log(`health ${std.id}/${subjectOf(dir).id}: ${bandOf(result.findings)}`);
      errors += result.findings.filter((f) => isError(std, level, f)).length;
    }
    return errors ? 1 : 0;
  } catch (error) {
    console.error(`${std.id}: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
}

/** How long a check file may run before it counts as not judged (ms). */
export const CHECK_TIMEOUT = 60_000;

/** Runs a standard's check file by the protocol (a child process, a request on stdin), as `shtuk` does. After
 * `timeout` ms (CHECK_TIMEOUT by default) the check is stopped and the result is not judged, with the reason. */
export function runCheckFile(stdDir: string, followerDir: string, opts: RunOptions = {}): Ran {
  const job = checkJob(stdDir, followerDir, opts);
  if ('err' in job) return job;
  const r = Bun.spawnSync(job.cmd, { cwd: job.cwd, stdin: job.stdin, stdout: 'pipe', stderr: 'pipe', timeout: job.timeout });
  return ranOf(r.exitCode, !!r.exitedDueToTimeout, r.stdout.toString(), r.stderr.toString(), job.timeout);
}

/** The same without waiting in place, so that whoever judges many followers can judge some at once. */
export async function runCheckFileAsync(stdDir: string, followerDir: string, opts: RunOptions = {}): Promise<Ran> {
  const job = checkJob(stdDir, followerDir, opts);
  if ('err' in job) return job;
  const p = Bun.spawn(job.cmd, { cwd: job.cwd, stdin: job.stdin, stdout: 'pipe', stderr: 'pipe' });
  // What the check started may hold its output open after the check was stopped, so nobody waits for the end of it.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((done) => { timer = setTimeout(() => { p.kill(); done(undefined); }, job.timeout); });
  const got = await Promise.race([Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]), late]);
  clearTimeout(timer);
  return got ? ranOf(got[2], false, got[0], got[1], job.timeout) : ranOf(null, true, '', '', job.timeout);
}

type RunOptions = { roots?: string[]; level?: Level; tmp?: string; base?: string | null; timeout?: number };
type Ran = { code: number; result?: Result; err: string };

function checkJob(stdDir: string, followerDir: string, opts: RunOptions): Ran | { cmd: string[]; cwd: string; stdin: Uint8Array<ArrayBuffer>; timeout: number } {
  const std = subjectOf(stdDir);
  const subject = subjectOf(followerDir);
  const check = std.header.standard?.check;
  if (!check) return { code: 2, err: `${std.id} has no standard.check` };
  const request: Request = {
    protocol: 1, standard: { id: std.id, version: std.version, dir: std.dir }, package: subject,
    level: opts.level ?? levelOf(stdDir), project: null, roots: opts.roots ?? [dirname(followerDir)],
    tmp: opts.tmp ?? followerDir, base: opts.base ?? null,
  };
  return { cmd: ['bun', join(std.dir, check)], cwd: subject.dir, stdin: new TextEncoder().encode(JSON.stringify(request)), timeout: opts.timeout ?? CHECK_TIMEOUT };
}

function ranOf(code: number | null, late: boolean, out: string, err: string, timeout: number): Ran {
  // A check that runs over its time did not judge: a note, never a finding.
  if (late)
    return { code: 2, result: { protocol: 1, cases: { run: 0, passed: 0, skipped: 0 }, findings: [], note: `not judged: the check ran over ${timeout / 1000} s` }, err };
  try {
    return { code: code ?? 2, result: JSON.parse(out) as Result, err };
  } catch {
    return { code: 2, err: err || out };
  }
}

/** The entry point of a doctor action: `bun doctor.ts [folder]... [--roots a,b]`. For each follower it prints the
 * band, the `fill:` markers left, each finding with the fix that repairs it, and ends with the one command to run
 * next. It changes nothing. */
export async function doctorMain(std: Standard, argv: readonly string[] = process.argv.slice(2), print: (line: string) => void = console.log): Promise<number> {
  const { options, positionals } = helperArgs(argv);
  const dirs = positionals.length ? positionals.map((p) => resolve(p)) : [process.cwd()];
  const next: string[] = [];
  for (const dir of dirs) {
    const roots = options.roots ? options.roots.split(',').map((r) => resolve(r)) : [dirname(dir), dirname(std.dir)];
    const subject = subjectOf(dir);
    const result = await judge(std, subject, { roots, base: options.base ?? null });
    const here = relative(process.cwd(), dir) || '.';
    print(`${std.id}/${subject.id}: ${bandOf(result.findings)}${result.note ? ` (${result.note})` : ''}`);
    const fills = fillMarkers(dir);
    for (const f of fills) print(`  fill: ${f}`);
    const byFix = new Map<string, Finding[]>();
    for (const f of result.findings) {
      const key = f.fix ?? '';
      byFix.set(key, [...(byFix.get(key) ?? []), f]);
    }
    for (const [fix, list] of [...byFix].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      for (const f of list) print(`  ${findingLine(f)}`);
      if (!fix) continue;
      const file = resolveFix(fix, roots, { id: std.id, dir: std.dir });
      next.push(file ? `(cd ${here} && bun ${relative(dir, file)} --apply)` : `${fix} is not at hand: add its package to --roots`);
    }
    if (!byFix.size && fills.length) next.push(`replace the fill: markers in ${here}, then run bun test there`);
    else if ([...byFix.keys()].some((k) => !k)) next.push(`write what each finding without a fix expects in ${here} (no script can)`);
  }
  print(next.length ? `next: ${[...new Set(next)][0]}` : 'next: nothing; every follower keeps the standard');
  return 0;
}

/** The entry point of a pre-commit hook: judges the followers of the standard that the staged change touches and
 * prints their findings. It refuses the commit only on an `error` at the standard's level (checks report; they do
 * not refuse otherwise). Run from the repository root. */
export async function hookMain(std: Standard, print: (line: string) => void = console.error): Promise<number> {
  const staged = Bun.spawnSync(['git', 'diff', '--cached', '--name-only', '--diff-filter=ACMR'], { stdout: 'pipe', stderr: 'pipe' });
  if (staged.exitCode !== 0) return 0;
  const top = process.cwd();
  const folders = new Set<string>();
  for (const rel of staged.stdout.toString().split('\n').filter(Boolean)) {
    let dir = dirname(join(top, rel));
    const isFollower = (d: string) => existsSync(join(d, 'package.md')) || existsSync(join(d, 'build.yaml'));
    while (dir.startsWith(top) && dir !== top && !isFollower(dir)) {
      // An application's manifest inside a package (a template, a fixture) does not hide the package around it.
      if (existsSync(join(dir, 'app.json'))) folders.add(dir);
      dir = dirname(dir);
    }
    if (dir !== top && isFollower(dir)) folders.add(dir);
  }
  // A project head at the repository root that follows the standard is judged on every commit.
  if (staged.stdout.toString().trim() && !existsSync(join(top, 'package.md')) && existsSync(join(top, 'index.md'))) folders.add(top);
  const level = levelOf(std.dir);
  let errors = 0;
  for (const dir of [...folders].sort()) {
    let subject: Subject;
    try {
      subject = subjectOf(dir);
    } catch {
      continue;
    }
    if (!follows(subject.header, std.id)) continue;
    const result = await judge(std, subject, { roots: [dirname(dir), dirname(std.dir)], level });
    for (const f of result.findings) print(findingLine(f, `${relative(top, dir) || "."}/`));
    errors += result.findings.filter((f) => isError(std, level, f)).length;
  }
  return errors ? 1 : 0;
}

// ---- a small JSON Schema reader, enough for the fields schemas of standards ----------------------------------------

/** Problems of `value` against `schema`: const, enum, type, minLength, pattern, minItems, uniqueItems, items,
 * contains, properties, required, minProperties, propertyNames, additionalProperties, $ref to `#/$defs/...`, allOf,
 * anyOf, if/then/else, not, and the `x-requires-base` map of std-package (base keys it makes mandatory). Each problem names its path. */
export function schemaProblems(schema: any, value: unknown, path = '', root: any = schema): string[] {
  if (schema === true || schema == null) return [];
  if (schema === false) return [`${path || 'the value'} is not allowed`];
  if (schema.$ref) {
    const ref = String(schema.$ref).replace(/^#\//, '').split('/').reduce((s: any, k: string) => s?.[k], root);
    return schemaProblems(ref, value, path, root);
  }
  const at = path || 'the header';
  const out: string[] = [];
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : Number.isInteger(value) ? 'integer' : typeof value;
  if ('const' in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) out.push(`${at} is ${JSON.stringify(value)}, not ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.some((e: unknown) => JSON.stringify(e) === JSON.stringify(value))) out.push(`${at} is ${JSON.stringify(value)}, not one of ${schema.enum.map((e: unknown) => JSON.stringify(e)).join(', ')}`);
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const ok = types.some((t: string) => t === type || (t === 'number' && type === 'integer'));
    if (!ok) return [...out, `${at} is ${type}, not ${types.join(' or ')}`];
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) out.push(`${at} is empty`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) out.push(`${at} "${value}" does not match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) out.push(`${at} has fewer than ${schema.minItems} items`);
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) out.push(`${at} repeats an item`);
    if (schema.items) value.forEach((v, i) => out.push(...schemaProblems(schema.items, v, `${path}[${i}]`, root)));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const join_ = (k: string) => (path ? `${path}.${k}` : k);
    for (const k of schema.required ?? []) if (!(k in obj)) out.push(`${join_(k)} is absent`);
    for (const [k, s] of Object.entries(schema['x-requires-base'] ?? {})) {
      if (!(k in obj)) { if (!(schema.required ?? []).includes(k)) out.push(`${join_(k)} is absent`); }
      else out.push(...schemaProblems(s, obj[k], join_(k), root));
    }
    if (schema.minProperties !== undefined && Object.keys(obj).length < schema.minProperties) out.push(`${at} has fewer than ${schema.minProperties} keys`);
    for (const k of Object.keys(obj)) {
      if (schema.propertyNames) out.push(...schemaProblems(schema.propertyNames, k, `${join_(k)} (the name)`, root));
      if (schema.properties && k in schema.properties) out.push(...schemaProblems(schema.properties[k], obj[k], join_(k), root));
      else if (schema.additionalProperties !== undefined) out.push(...schemaProblems(schema.additionalProperties, obj[k], join_(k), root));
    }
  }
  if (Array.isArray(value) && schema.contains && !value.some((v, i) => !schemaProblems(schema.contains, v, `${path}[${i}]`, root).length))
    out.push(`${at} has no item that matches ${JSON.stringify(schema.contains)}`);
  for (const s of schema.allOf ?? []) out.push(...schemaProblems(s, value, path, root));
  if (Array.isArray(schema.anyOf)) {
    const each = schema.anyOf.map((s: any) => schemaProblems(s, value, path, root));
    if (!each.some((p: string[]) => !p.length)) out.push(`${at} matches none of ${schema.anyOf.length} forms (${each.map((p: string[]) => p[0]).join('; ')})`);
  }
  if (schema.if) {
    const holds = !schemaProblems(schema.if, value, path, root).length;
    if (holds && schema.then) out.push(...schemaProblems(schema.then, value, path, root));
    if (!holds && schema.else) out.push(...schemaProblems(schema.else, value, path, root));
  }
  if (schema.not && !schemaProblems(schema.not, value, path, root).length) out.push(`${at} must not match ${JSON.stringify(schema.not)}`);
  return out;
}

/** Imports a module as its file is now: a file changed since an earlier import in this process is loaded again. */
let importing = 0;
export async function freshImport(path: string): Promise<any> {
  importing++;
  try {
    return await import(`${path}?mtime=${statSync(path).mtimeMs}`);
  } finally {
    importing--;
  }
}

/** An absolute path, or the path resolved against `base`. */
export const abs = (path: string, base: string) => (isAbsolute(path) ? path : resolve(base, path));
