import { DurableObject } from 'cloudflare:workers';
import { load, JSON_SCHEMA } from 'js-yaml';
import { makeApi, type Host } from './shtuk/core/api.ts';
import { handleMcp } from './shtuk/core/mcp.ts';
import { packageLock, packageRoot, type PackageCatalog, type PackageHost } from './shtuk/core/packages.ts';
import type { Store } from './shtuk/core/store.ts';

type Env = { SPACE_INFO: string; ASSETS?: Fetcher };

function bundledPackages(assets: Fetcher): PackageHost {
  const asset = async (path: string) => {
    const response = await assets.fetch('https://assets.internal' + path);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Cannot read bundled asset: ${path}`);
    return response.text();
  };
  // The plain deploy command copies installed package assets. The gallery staging command
  // puts these two files there so it can use the same deploy entry point as other spaces.
  const metadata = async (path: string) => (await asset(path)) ?? asset('/_pkg/gallery' + path);
  let registry: PackageCatalog | undefined;
  let lock: string | null | undefined;
  return {
    async registry() {
      if (registry) return registry;
      const text = await metadata('/_registry.json');
      return registry = text === null ? { packages: [] } : JSON.parse(text) as PackageCatalog;
    },
    async seed(path) {
      if (path === packageLock) {
        if (lock === undefined) lock = await metadata('/_packages.lock');
        return lock;
      }
      if (!path.startsWith(packageRoot + '/')) return null;
      return asset('/_pkg/' + path.slice(packageRoot.length + 1).split('/').map(encodeURIComponent).join('/'));
    },
  };
}

export class Space extends DurableObject<Env> implements Store {
  private readonly sql = this.ctx.storage.sql;
  private readonly call: ReturnType<typeof makeApi>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec('CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, text TEXT NOT NULL, updated INTEGER NOT NULL)');
    const info: Host['info'] = JSON.parse(env.SPACE_INFO);
    this.call = makeApi(this, { parse: (text) => load(text, { schema: JSON_SCHEMA }) }, {
      info, packages: env.ASSETS && bundledPackages(env.ASSETS),
    });
  }

  async get(path: string): Promise<string | null> {
    return this.sql.exec<{ text: string }>('SELECT text FROM files WHERE path = ?', path).toArray()[0]?.text ?? null;
  }

  async put(path: string, text: string): Promise<void> {
    this.sql.exec(
      'INSERT INTO files VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET text = excluded.text, updated = excluded.updated',
      path, text, Date.now(),
    );
  }

  async list(prefix: string): Promise<string[]> {
    const start = prefix.endsWith('/') ? prefix : prefix + '/';
    // In binary collation, replacing the trailing slash with '0' bounds the subtree.
    return this.sql.exec<{ path: string }>(
      'SELECT path FROM files WHERE path >= ? AND path < ?', start, start.slice(0, -1) + '0',
    ).toArray().map(({ path }) => path).sort();
  }

  async fetch(request: Request): Promise<Response> {
    const headers = { 'Cache-Control': 'no-store' };
    if (new URL(request.url).pathname === '/mcp') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers });
      }
      const result = await handleMcp(body, this.call);
      return result === null ? new Response(null, { status: 202, headers }) : Response.json(result, { headers });
    }
    try {
      const { do: action, ...params } = await request.json() as Record<string, unknown>;
      if (typeof action !== 'string') throw new Error('Expected an action in "do"');
      return Response.json({ result: await this.call(action, params) }, { headers });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 400, headers });
    }
  }
}
