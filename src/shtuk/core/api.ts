import { type WriteChecks, writeChecked } from './checks.ts';
import { digest } from './digest.ts';
import { packageApi, type PackageHost } from './packages.ts';
import { type Store, isSpacePath } from './store.ts';
import { toolAction, tools } from './tools.ts';

export type Yaml = { parse(text: string): unknown };
export type SpaceInfo = {
  name: string;
  layout: { package: string; file: string };
  lenses: { id: string; package: string; file: string; title: string; for: string; slot: 'main' | 'panel' }[];
};
export type Host = { info: SpaceInfo; checks?: WriteChecks; packages?: PackageHost };
export type ApiCall = (action: string, params: unknown) => Promise<unknown>;

type Meta = Record<string, unknown>;
const isMap = (value: unknown): value is Meta => !!value && typeof value === 'object' && !Array.isArray(value);
const fileTitle = (path: string) => path.slice(path.lastIndexOf('/') + 1, -3);

function checkedPath(path: unknown, markdown = false): string {
  if (!isSpacePath(path) || (markdown && !path.endsWith('.md'))) throw new Error('Invalid space path');
  return path;
}

function splitPage(text: string) {
  const match = /^---(\r?\n)([\s\S]*?)^---(?:\r?\n|$)/m.exec(text);
  if (!match || match.index !== 0) return { header: '', body: text, head: '', eol: '\n' };
  return { header: match[0], body: text.slice(match[0].length), head: match[2], eol: match[1] };
}

function parseMeta(yaml: Yaml, head: string): Meta {
  if (!head.trim()) return {};
  const meta = yaml.parse(head);
  if (meta == null && !head.split(/\r?\n/).some((line) => line.trim() && !line.trimStart().startsWith('#'))) return {};
  if (!isMap(meta)) throw new Error('Front matter must be a YAML map');
  return meta;
}

function replaceMeta(yaml: Yaml, head: string, changes: Meta, eol: string): string {
  const previous = parseMeta(yaml, head);
  const fields = new Map(Object.entries(changes));
  const field = (key: string, value: unknown) => {
    const name = /^[A-Za-z_][\w.-]*$/.test(key) && !/^(true|false|null)$/i.test(key) ? key : JSON.stringify(key);
    return `${name}: ${JSON.stringify(value)}`;
  };
  const lines = head ? head.replace(/\r?\n$/, '').split(/\r?\n/) : [];
  const indent = lines.find((line) => line.trim() && !line.trimStart().startsWith('#'))?.match(/^ */)?.[0] ?? '';
  const next: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], content = line.slice(indent.length);
    const key = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#{}[\]?:][^:]*?):(?=\s|$)/.exec(content)?.[0];
    const name = key?.slice(0, -1).trimEnd();
    const update = name?.startsWith('"') || name?.startsWith("'")
      ? Object.keys(yaml.parse(`${name}: null`) as Meta)[0]
      : name;
    if (!line.startsWith(indent) || update === undefined || !fields.has(update)) {
      next.push(line);
      continue;
    }
    next.push(indent + field(update, fields.get(update)));
    fields.delete(update);
    while (i + 1 < lines.length) {
      const continuation = lines[i + 1].slice(indent.length);
      if (!lines[i + 1].startsWith(indent) || !/^(?:[ \t]+\S|-(?:\s|$))/.test(continuation)) break;
      i++;
    }
  }
  next.push(...[...fields].map(([key, value]) => indent + field(key, value)));
  const merged = { ...previous, ...changes };
  const candidate = next.join(eol) + eol;
  try {
    const parsed = parseMeta(yaml, candidate);
    if (Object.keys(parsed).length === Object.keys(merged).length && Object.entries(merged).every(
      ([key, value]) => Object.hasOwn(parsed, key) && JSON.stringify(parsed[key]) === JSON.stringify(value),
    )) return candidate;
  } catch { /* A flow map or alias may need rewriting as individual keys. */ }
  const rewritten = Object.entries(merged).map(([key, value]) => field(key, value)).join(eol) + eol;
  parseMeta(yaml, rewritten);
  return rewritten;
}

const fileRevision = async (text: string | null) => text === null ? 'missing' : (await digest(text)).slice(0, 32);

class RevisionConflict extends Error {
  readonly kind = 'conflict';

  constructor(readonly revision: string, readonly text: string | null) {
    // Hosts and sandboxed shells forward only Error.message.
    super(JSON.stringify({ kind: 'conflict', message: 'The file changed since you read it.', revision, text }));
  }
}

function sameFields(yaml: Yaml, base: string, current: string, patch: Meta) {
  if (base === current) return true;
  let remaining = 1024;
  function equal(a: unknown, b: unknown): boolean {
    if (--remaining < 0) return false;
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const prototype = Object.getPrototypeOf(a);
    if (prototype !== Object.getPrototypeOf(b) || ![null, Object.prototype, Array.prototype].includes(prototype)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) =>
      Object.hasOwn(b, key) && equal((a as Meta)[key], (b as Meta)[key]));
  }
  try {
    const before = parseMeta(yaml, base);
    const now = parseMeta(yaml, current);
    return Object.keys(patch).every((key) => Object.hasOwn(before, key) === Object.hasOwn(now, key)
      && equal(before[key], now[key]));
  } catch {
    return false;
  }
}

export function makeApi(store: Store, yaml: Yaml, host: Host): ApiCall {
  const packages = packageApi(store, yaml, host.info, host.packages);
  // shortcut: retain recent headers in memory for merges, fall back to a conflict after eviction or restart.
  const readHeaders = new Map<string, string>();
  const headerKey = (path: string, revision: string) => path + '\0' + revision;
  async function readPage(path: string) {
    const text = await store.get(path);
    if (text === null) throw new Error(`File not found: ${path}`);
    const { head, body } = splitPage(text);
    return { text, head, meta: parseMeta(yaml, head), body };
  }

  const title = (path: string, meta: Meta) => meta.title || fileTitle(path);
  const list = async (prefix = '/') => (await store.list(prefix)).filter(isSpacePath).sort();
  const markdown = (paths: string[]) => paths.filter((path) => path.endsWith('.md'));
  let writes = Promise.resolve();

  async function call(action: string, params: unknown): Promise<unknown> {
    const args = isMap(params) ? params : {};
    switch (action) {
      case 'space.info': return packages.spaceInfo();
      case 'space.tools': return tools.map((tool) => ({ ...tool, action: toolAction(tool.name) }));
      case 'packages.list': return packages.installed();
      case 'gallery.list': return packages.gallery();
      case 'packages.install': return packages.install(args.id);
      case 'project.create': return packages.install(args.blueprint, { at: args.at, defaults: args.defaults });
      case 'tree':
        return Promise.all(markdown(await list()).map(async (path) => {
          const { meta } = await readPage(path);
          return { path, type: meta.type ?? 'Page', title: title(path, meta), icon: meta.icon ?? null };
        }));
      case 'records.list': {
        const path = checkedPath(args.collection, true);
        const { meta } = await readPage(path);
        if (meta.type !== 'Collection') throw new Error(`Not a Collection: ${path}`);
        const folder = (isMap(meta.items) ? meta.items.path : undefined) || meta.writeTo;
        const dir = typeof folder === 'string' ? folder.replace(/\/$/, '') : folder;
        const prefix = folder === '/' ? '/' : checkedPath(dir) + '/';
        const direct = markdown(await list(prefix)).filter((item) => item.startsWith(prefix) && !item.slice(prefix.length).includes('/'));
        const items = await Promise.all(direct.map(async (item) => {
          const { meta } = await readPage(item);
          return { path: item, meta, title: title(item, meta) };
        }));
        return { collection: { path, title: title(path, meta), icon: meta.icon ?? null, properties: meta.properties ?? {} }, items };
      }
      case 'records.read': {
        const path = checkedPath(args.path, true);
        const { text, head, meta, body } = await readPage(path);
        const revision = await fileRevision(text);
        if (head.length <= 32_768) {
          const key = headerKey(path, revision);
          readHeaders.delete(key);
          readHeaders.set(key, head);
          const oldest = readHeaders.keys().next().value;
          if (readHeaders.size > 64 && oldest !== undefined) readHeaders.delete(oldest);
        }
        return { path, meta, body, revision };
      }
      case 'records.write': {
        const path = checkedPath(args.path, true);
        const { meta, body, revision } = args;
        if (meta !== undefined && !isMap(meta)) throw new Error('meta must be a map');
        if (body !== undefined && typeof body !== 'string') throw new Error('body must be a string');
        if (revision !== undefined && typeof revision !== 'string') throw new Error('revision must be a string');
        const text = await store.get(path);
        const page = splitPage(text ?? '');
        if (revision !== undefined) {
          const current = await fileRevision(text);
          if (revision !== current) {
            const base = readHeaders.get(headerKey(path, revision));
            if (text === null || base === undefined || body !== undefined || !meta || !Object.keys(meta).length
              || !sameFields(yaml, base, page.head, meta)) throw new RevisionConflict(current, text);
          }
        }
        let header = page.header;
        if (meta && Object.keys(meta).length) {
          const head = replaceMeta(yaml, page.head, meta, page.eol);
          header = `---${page.eol}${head}---${page.eol}`;
        } else if (header && body && !header.endsWith('\n')) {
          header += page.eol;
        }
        return writeChecked(store, host.checks, path, header + (body ?? page.body), (text) => parseMeta(yaml, splitPage(text).head));
      }
      case 'space.export': {
        const files = await Promise.all((await list()).map(async (path) => ({ path, text: await store.get(path) })));
        return { files: files.filter((file) => file.text !== null) };
      }
      case 'space.import': {
        if (!Array.isArray(args.files)) throw new Error('files must be an array');
        const files = args.files.map((file: unknown) => {
          if (!isMap(file) || typeof file.text !== 'string') throw new Error('File text must be a string');
          return { path: checkedPath(file.path), text: file.text };
        });
        for (const { path, text } of files) await store.put(path, text);
        return { count: files.length };
      }
      default: throw new Error(`Unknown action: ${action}`);
    }
  }

  return (action, params) => {
    if (!['records.write', 'space.import', 'packages.install', 'project.create'].includes(action)) return call(action, params);
    const result = writes.then(() => call(action, params));
    writes = result.then(() => {}, () => {});
    return result;
  };
}
