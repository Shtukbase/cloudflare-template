// A new package that begins as a working copy of a built one of the same kind: the names change in the code, and what is
// still a fact of the other one keeps its name, so a person (and `shtuk ready`) sees what is left. Pure: texts in and out.
// The scaffolds of connectors, implementations and panes are built on it.

/** What a working copy takes over: everything the package runs on, with the tests and what they read (a sandbox profile, a
 * template, a table). The page, the pictures, the actions and the story of its own are of the new package alone. */
export const filesToCopy = (path: string): boolean =>
  // A page under examples/ is what the tests and the page of the package read.
  /^examples\/[^/]+\.md$/.test(path) || !/^(?:actions|pages|judges|patches|proof|gallery)\/|^conformance\/world-cases\.json$|(?:^|\/)(?:node_modules\/|Dockerfile$)|\.(?:md|png|jpe?g|gif|webp|ico|woff2?|ttf|wasm|pdf|zip|mp[34]|wav|sqlite)$/i.test(path) && path !== 'icon.svg';

/** The follower that the page of a contract calls the one to copy. */
export const namedToCopy = (page: string): string | undefined => /`([a-z0-9][a-z0-9-]*)`\s+is\s+the\s+one\s+to\s+copy/.exec(page)?.[1];

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const pascal = (name: string) => name.replace(/[^\p{L}\p{N}]+(.)?/gu, (_, c: string | undefined) => (c ?? '').toUpperCase());
const words = (id: string) => id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
const camel = (id: string) => { const all = words(id); return all.charAt(0).toLowerCase() + all.slice(1); };

/** What two ids of one family do not share: `channel-slack` and `channel-cloudflare-email` give `slack` and
 * `cloudflare-email`. Undefined when nothing is left of one of them. */
export function apart(from: string, to: string): [string, string] | undefined {
  const a = from.split('-'), b = to.split('-');
  while (a.length > 1 && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); }
  return a.length === from.split('-').length ? undefined : [a.join('-'), b.join('-')];
}

type Part = { kind: 'code' | 'text' | 'comment'; text: string };
/** The source in its parts: code, the words inside quotes (with the quotes), and comments. A name is written one way in
 * code (`appleNews`) and another in words ("Apple News"). It reads line ends as the end of a quote, so a stray apostrophe
 * in a page or a YAML file spoils one line at most. */
export function partsOf(source: string): Part[] {
  const out: Part[] = [];
  let from = 0, kind: Part['kind'] = 'code', at = 0;
  const turn = (to: Part['kind'], end: number) => { if (end > from) out.push({ kind, text: source.slice(from, end) }); from = end; kind = to; };
  /** What closes each open template: its own `}` depth. */
  const templates: number[] = [];
  let depth = 0;
  const template = () => {
    for (; at < source.length; at++) {
      if (source[at] === '\\') at++;
      else if (source[at] === '`') { at++; turn('code', at); return; }
      else if (source.startsWith('${', at)) { at += 2; templates.push(depth); depth = 0; turn('code', at); return; }
    }
  };
  while (at < source.length) {
    const c = source[at]!, before = source[at - 1];
    if (c === '`') { turn('text', at++); template(); }
    else if (c === '}' && templates.length && depth === 0) { depth = templates.pop()!; turn('text', at++); template(); }
    else if (c === '"' || c === "'") {
      turn('text', at++);
      while (at < source.length && source[at] !== c && source[at] !== '\n') at += source[at] === '\\' ? 2 : 1;
      if (source[at] === c) at++;
      turn('code', at);
    } else if ((source.startsWith('// ', at) || source.startsWith('//\n', at)) && (!before || /\s/.test(before)) || source.startsWith('/*', at) && (!before || /[\s({,]/.test(before))) {
      const end = source[at + 1] === '/' ? source.indexOf('\n', at) : source.indexOf('*/', at + 2) + 2;
      turn('comment', at);
      at = end < at + 2 ? source.length : end;
      turn('code', at);
    } else if (c === '/' && /(?:^|[=(,:[!&|?{};>\n]|\breturn)\s*$/.test(source.slice(Math.max(0, at - 12), at)) && /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//.test(source.slice(at, at + 400))) {
      turn('text', at);
      at += /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//.exec(source.slice(at, at + 400))![0].length;
      turn('code', at);
    } else { if (c === '{') depth++; else if (c === '}') depth = Math.max(0, depth - 1); at++; }
  }
  turn('code', source.length);
  return out;
}

/** The names of the code that are made of an id: `secretsFiles`, `SecretsFiles`, `SECRETS_FILES`. With `brand` the last
 * word of the id is a name of its own (Slack in `channel-slack`) and changes inside other names too: `slackCapabilities`,
 * `createSlackAdapter`, `SLACK_API`. Inside quotes a word that begins an address or a key keeps its name, and so does a part
 * of a header (`Paddle-Signature`). */
function identifiers(ids: readonly [string, string], brand: boolean, code: boolean): [RegExp, string][] {
  const out: [RegExp, string][] = [];
  const add = ([from, to]: readonly [string, string]) => {
    const upper = (id: string) => id.toUpperCase().replaceAll('-', '_');
    out.push([new RegExp(`\\b${camel(from)}(?=[A-Z(]|${code ? '\\b' : '\\b(?![-.\'"`:/\\\\])'})`, 'g'), camel(to)], [new RegExp(code ? `${words(from)}(?![a-z])` : `(?<!-)${words(from)}(?![a-z-])`, 'g'), words(to)], [new RegExp(`(?<![A-Z])${upper(from)}(?=_|\\b)`, 'g'), upper(to)]);
  };
  if (ids[0].includes('-') || code) add(ids);
  const parts = brand ? apart(...ids) : undefined;
  if (parts) add(parts);
  return out;
}

/** The names a file takes from another package (`readCompose` of a contract): that package keeps them, so a copy keeps them too. */
const borrowed = (text: string, id: string): string[] => [...text.matchAll(/\b(?:import|export)(?: type)? \{([^}]*)\} from ['"](?:\.\.\/)+([a-z0-9-]+)\/[^'"]*['"]/g)]
  .filter(([, , from]) => from !== id && !/^(?:src|lib|test|tests|conformance|demo|view|actions|scripts|standard)$/.test(from!))
  .flatMap(([, list]) => list!.split(',').map((n) => n.replace(/^\s*type /, '').split(' as ')[0]!.trim()).filter((n) => /^\w+$/.test(n)));

/** The names of the model become the names of the new package in the code (not in a header such as `Stripe-Signature`, nor in
 * an address such as `ntfy.sh`), and stay in its comments: a comment tells a fact of the other system, and the name says so
 * until somebody writes the fact of this one. */
export function renamed(whole: string, names: readonly (readonly [string, string])[], ids: readonly [string, string], o: { brand?: boolean } = {}): string {
  const kept = [...new Set(borrowed(whole, ids[0]))];
  const text = kept.length ? whole.replace(new RegExp(`\\b(?:${kept.join('|')})\\b`, 'g'), (name) => `\uE000${kept.indexOf(name)}\uE001`) : whole;
  const inCode = identifiers(ids, !!o.brand, true), inText = identifiers(ids, !!o.brand, false);
  // An id of one word (`webdav`) is a word of the language too: in words it stands for the package only alone.
  const id = new RegExp(ids[0].includes('-') ? escaped(ids[0]) : `(?<![\\w./@-])${escaped(ids[0])}(?![\\w./-])`, 'g');
  const said = (part: string, code: boolean) => (code ? inCode : inText).reduce((s, [from, to]) => s.replace(from, to), names.reduce((s, [from, to]) => s.replace(new RegExp(`(\\w?)${escaped(from)}(?![a-z-]${code ? '' : '|\\\\?\\.[a-z]|/'})`, 'g'), (all, before: string, at: number, whole: string) => {
    if (!before && (whole[at - 1] === '-' || (!code && /[./@]/.test(whole[at - 1] ?? '')))) return all;
    const joined = /\w/.test(before) || /\w/.test(whole[at + all.length] ?? '');
    if (!joined && !code) return before + to;
    const name = pascal(to);
    return before + (!before && /^[a-z]/.test(from) ? name.charAt(0).toLowerCase() + name.slice(1) : name);
  }), part));
  // A name the vendor writes in small letters (authentik, ntfy) is the same word as the id: alone in quotes it is the id, unless
  // the field shows it to a person.
  const own = o.brand ? apart(...ids) : undefined;
  const small = own && names.some(([from]) => from === own[0]) ? new RegExp(`^(['"\`])${escaped(own[0])}\\1$`) : undefined;
  const shown = /\b(?:title|vendor|system|name|label)\??:\s*$/;
  return partsOf(text).map(({ kind, text: part }, i, all) => {
    if (small && kind === 'text' && small.test(part) && !shown.test(all[i - 1]?.text ?? '')) return part.replace(own![0], () => own![1]);
    const now = kind === 'comment' ? part : said(part, kind === 'code');
    return kind === 'comment' && !ids[0].includes('-') ? now : now.replace(id, () => ids[1]);
  }).join('').replace(/\uE000(\d+)\uE001/g, (_, n: string) => kept[Number(n)]!);
}

/** The files named after the model (`src/slack.ts`, `conformance/fake-slack.ts`) under the name of the new package, and the
 * mentions of those files in all of them. `own`: what the two ids do not share. */
export function filesRenamed(files: ReadonlyMap<string, string>, own: readonly [string, string]): Map<string, string> {
  const named = new RegExp(`(?<=/|-)${escaped(own[0])}(?=[.-])`), base = (path: string) => path.slice(path.lastIndexOf('/') + 1);
  const to = (path: string) => path.slice(0, path.length - base(path).length) + `/${base(path)}`.replace(named, () => own[1]).slice(1);
  const moved = [...files.keys()].filter((path) => to(path) !== path).map((path) => [`/${base(path)}`, `/${base(to(path))}`] as const);
  return new Map([...files].map(([path, text]) => [to(path), moved.reduce((s, [from, now]) => s.replaceAll(from, now), text)]));
}

/** Whether the model stands on an npm package of its own name (`charts-echarts` on `echarts`): then that word is the name of a library, and
 * a copy that changed it would import what nobody publishes. */
export function isLibrary(files: ReadonlyMap<string, string>, name: string): boolean {
  let page: { dependencies?: object; devDependencies?: object };
  try { page = JSON.parse(files.get('package.json') ?? '{}'); } catch { return false; }
  return Object.keys({ ...page.dependencies, ...page.devDependencies }).some((id) => id === name || id.endsWith(`/${name}`));
}

/** The sentences in quotes that name the model. In a copy they name the new system, and nobody has checked that they are true of it: a limit,
 * a right, a way to do it by hand. Short words (`Slack did not answer`) hold of every system and are left out. */
export function claimsOf(files: ReadonlyMap<string, string>, names: readonly (string | undefined)[]): string[] {
  const known = names.filter((n): n is string => !!n && n.length > 2).map((n) => new RegExp(`(?<!\\w)${escaped(n)}(?!\\w)`));
  return known.length ? [...new Set([...files].filter(([path]) => /^src\/.*\.tsx?$/.test(path)).flatMap(([, text]) => partsOf(text).filter((p) => p.kind === 'text').map((p) => p.text.replace(/^['"`}\s]+|(?:['"`]|\$\{)+$/g, '').replace(/\s+/g, ' '))
    .filter((said) => said.split(' ').length >= 8 && known.some((name) => name.test(said)))))] : [];
}

/** A source without the comment it begins with, which speaks of the model. */
export const withoutHead = (text: string) => text.replace(/^(?:\/\/.*\n)+\n?/, '');
