// A space of a few Markdown files in memory, which answers a page as `shtuk serve` does: the same actions, the same shapes,
// a revision with every read and a conflict for a write over a newer text. For tests of a page that reads and writes.
import type { Json, JsonObject } from '../../contract-app/src/index.ts';

const HEAD = /^---\r?\n([\s\S]*?)^---(?:\r?\n|$)/m;
const map = (value: unknown): value is JsonObject => !!value && typeof value === 'object' && !Array.isArray(value);

/** The header and the text of a page. */
export function split(text: string): { meta: JsonObject; head: string; body: string } {
  const match = HEAD.exec(text);
  if (!match || match.index !== 0) return { meta: {}, head: '', body: text };
  const meta = Bun.YAML.parse(match[1]!) as unknown;
  return { meta: map(meta) ? meta : {}, head: match[0], body: text.slice(match[0].length) };
}

export type Written = { path: string; body?: string; meta?: JsonObject };

export class MemorySpace {
  /** Whole files by their path. Change one here to play a change made elsewhere, then tell the page. */
  readonly files = new Map<string, string>();
  /** Every write that was kept, in order. */
  readonly writes: Written[] = [];
  /** Every action the page asked for. */
  readonly calls: { action: string; params: JsonObject }[] = [];
  /** Words every write is refused with, while they are set. */
  refuses: string | null = null;
  /** Milliseconds before every answer. */
  slow = 0;

  constructor(files: Record<string, string>, readonly info: JsonObject = {}) {
    for (const [path, text] of Object.entries(files)) this.files.set(path, text);
  }

  text(path: string): string {
    const text = this.files.get(path);
    if (text === undefined) throw new Error(`File not found: ${path}`);
    return text;
  }
  body(path: string): string { return split(this.text(path)).body; }
  meta(path: string): JsonObject { return split(this.text(path)).meta; }
  revision(path: string): string { return Bun.hash(this.text(path)).toString(16); }

  #title(path: string, meta: JsonObject) { return String(meta.title ?? path.split('/').at(-1)!.replace(/\.md$/, '')); }

  answer(action: string, params: JsonObject): Json {
    this.calls.push({ action, params });
    const path = String(params.path ?? '');
    if (action === 'space.info') return { name: 'Space', layout: { package: 'layout-basic', file: 'shell.html' }, lenses: [], ...this.info };
    if (action === 'tree') return [...this.files.keys()].sort().map((at) => {
      const meta = this.meta(at);
      return { path: at, type: meta.type ?? 'Page', title: this.#title(at, meta), icon: meta.icon ?? null };
    });
    if (action === 'records.read') {
      const { meta, body } = split(this.text(path));
      return { path, meta, body, revision: this.revision(path) };
    }
    if (action === 'records.list') {
      const at = String(params.collection ?? ''), meta = this.meta(at);
      if (meta.type !== 'Collection') throw new Error(`Not a Collection: ${at}`);
      const folder = `${String((map(meta.items) && meta.items.path) || meta.writeTo || at.replace(/\.md$/, '')).replace(/\/$/, '')}/`;
      return {
        collection: { path: at, title: this.#title(at, meta), icon: meta.icon ?? null, properties: meta.properties ?? {} },
        items: [...this.files.keys()].filter((f) => f.startsWith(folder) && !f.slice(folder.length).includes('/')).sort()
          .map((f) => ({ path: f, meta: this.meta(f), title: this.#title(f, this.meta(f)) })),
      };
    }
    if (action === 'records.write') {
      if (this.refuses) throw new Error(this.refuses);
      const text = this.files.get(path) ?? null, page = split(text ?? '');
      if (params.revision !== undefined && params.revision !== (text === null ? 'missing' : this.revision(path)))
        throw new Error(JSON.stringify({ kind: 'conflict', message: 'The file changed since you read it.', revision: text === null ? 'missing' : this.revision(path), text }));
      const meta = map(params.meta) ? params.meta : undefined, body = params.body === undefined ? undefined : String(params.body);
      const next = { ...page.meta, ...meta };
      const head = meta && Object.keys(meta).length ? `---\n${Object.entries(next).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n` : page.head;
      this.files.set(path, head + (body ?? page.body));
      this.writes.push({ path, ...(body === undefined ? {} : { body }), ...(meta ? { meta } : {}) });
      return { path };
    }
    throw new Error(`Unknown action: ${action}`);
  }
}
