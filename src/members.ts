import { toolAction } from './shtuk/core/tools.ts';
import {
  mcpChallenge, noStore, randomSecret, sameSecret, secretHash, spaceCredential,
  type OAuthData,
} from './oauth.ts';
import { Space as BaseSpace } from './space.ts';

type Role = 'owner' | 'editor' | 'viewer';
type Member = { id: string; name: string; role: Role };
type Actor = Member & { client?: string };
const owner: Member = { id: 'owner', name: 'Space owner', role: 'owner' };
const reads = new Set(['space.info', 'space.tools', 'tree', 'records.list', 'records.read', 'space.export', 'packages.list', 'gallery.list']);

const error = (message: string, status: number) => Response.json({ error: message }, { status, headers: noStore });
const result = (value: unknown, status = 200) => Response.json({ result: value }, { status, headers: noStore });

export class Space extends BaseSpace {
  private readonly db = this.ctx.storage.sql;
  private readonly ownerToken?: string;
  private writing?: { actor: Actor; action: string };

  constructor(ctx: DurableObjectState, env: { SPACE_INFO: string; SPACE_TOKEN?: string }) {
    super(ctx, env);
    this.ownerToken = env.SPACE_TOKEN;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, hash TEXT NOT NULL UNIQUE
      );
      CREATE TABLE IF NOT EXISTS oauth (
        kind TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER,
        PRIMARY KEY (kind, key)
      );
      CREATE INDEX IF NOT EXISTS oauth_expiry ON oauth (expires);
      CREATE TABLE IF NOT EXISTS write_journal (
        id INTEGER PRIMARY KEY, at INTEGER NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL,
        "by" TEXT NOT NULL, by_name TEXT NOT NULL, client TEXT
      );
    `);
  }

  saveOAuth<K extends keyof OAuthData>(kind: K, key: string, value: OAuthData[K], expires?: number): void {
    this.db.exec('DELETE FROM oauth WHERE expires <= ?', Date.now());
    this.db.exec('INSERT INTO oauth VALUES (?, ?, ?, ?)', kind, key, JSON.stringify(value), expires ?? null);
  }

  readOAuth<K extends keyof OAuthData>(kind: K, key: string, consume = false): OAuthData[K] | null {
    const sql = consume
      ? 'DELETE FROM oauth WHERE kind = ? AND key = ? AND expires > ? RETURNING payload'
      : 'SELECT payload FROM oauth WHERE kind = ? AND key = ? AND (expires IS NULL OR expires > ?)';
    const row = this.db.exec<{ payload: string }>(sql, kind, key, Date.now()).toArray()[0];
    return row ? JSON.parse(row.payload) as OAuthData[K] : null;
  }

  activeMember(id: string): boolean {
    return this.member(id) !== null;
  }

  async credentialId(credential: string | null): Promise<string | null> {
    return (await this.actor(credential))?.id ?? null;
  }

  private member(id: string): Member | null {
    if (id === owner.id) return this.ownerToken ? owner : null;
    return this.db.exec<Member>('SELECT id, name, role FROM members WHERE id = ?', id).toArray()[0] ?? null;
  }

  private async actor(credential: string | null, resource?: string): Promise<Actor | null> {
    if (!credential) return null;
    if (this.ownerToken && sameSecret(credential, this.ownerToken)) return owner;
    if (!/^[\w-]{43}$/.test(credential)) return null;
    const hash = await secretHash(credential);
    const member = this.db.exec<Member>('SELECT id, name, role FROM members WHERE hash = ?', hash).toArray()[0];
    if (member || !resource) return member ?? null;

    const access = this.readOAuth('access', hash);
    const by = access?.resource === resource ? this.member(access.by) : null;
    return by && access ? { ...by, client: access.client } : null;
  }

  private journal(actor: Actor, action: string, target: string, now = Date.now()): void {
    this.db.exec('INSERT INTO write_journal (at, action, target, "by", by_name, client) VALUES (?, ?, ?, ?, ?, ?)',
      now, action, target, actor.id, actor.name, actor.client ?? null);
  }

  override async put(path: string, text: string): Promise<void> {
    const { actor, action } = this.writing ?? { actor: owner, action: 'space.setup' };
    this.ctx.storage.transactionSync(() => {
      const now = Date.now();
      this.db.exec(`
        INSERT INTO files VALUES (?, ?, ?)
        ON CONFLICT(path) DO UPDATE SET text = excluded.text, updated = excluded.updated`, path, text, now);
      this.journal(actor, action, path, now);
    });
  }

  private async members(action: string, body: Record<string, unknown>, actor: Actor): Promise<Response> {
    if (action === 'members.list') {
      return result(this.db.exec<Member>('SELECT id, name, role FROM members ORDER BY name, id').toArray());
    }
    if (action === 'members.add') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const role = body.role;
      if (!name || name.length > 100 || (role !== 'owner' && role !== 'editor' && role !== 'viewer')) {
        return error('Expected a name of up to 100 characters and a role of owner, editor or viewer', 400);
      }
      const id = crypto.randomUUID();
      const token = randomSecret();
      const hash = await secretHash(token);
      this.ctx.storage.transactionSync(() => {
        this.db.exec('INSERT INTO members VALUES (?, ?, ?, ?)', id, name, role, hash);
        this.journal(actor, action, id);
      });
      return result({ id, name, role, token });
    }
    if (action === 'members.remove') {
      if (typeof body.id !== 'string' || !body.id) return error('Expected a member id', 400);
      const id = body.id;
      return this.ctx.storage.transactionSync(() => {
        const removed = this.db.exec('DELETE FROM members WHERE id = ?', id).rowsWritten > 0;
        if (removed) this.journal(actor, action, id);
        return result({ removed });
      });
    }
    return error('Unknown member action', 400);
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const mcp = url.pathname === '/mcp';
    const credential = spaceCredential(request, !mcp);
    const actor = await this.actor(credential, mcp ? url.origin + url.pathname : undefined);
    if (!actor) {
      return mcp ? mcpChallenge(url, request.headers.has('Authorization')) : Response.json({ error: 'Unauthorized' }, {
        status: 401, headers: { ...noStore, 'WWW-Authenticate': 'Bearer' },
      });
    }
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...noStore, Allow: 'POST' } });
    const body = await request.clone().json().catch(() => null) as Record<string, unknown> | null;
    const tool = (body?.params as { name?: unknown } | undefined)?.name;
    const action = mcp
      ? body?.method === 'tools/call' && typeof tool === 'string' ? toolAction(tool) : null
      : typeof body?.do === 'string' ? body.do : null;
    if (!action || reads.has(action)) return super.fetch(request);
    if (actor.role !== 'owner' && !(actor.role === 'editor' && action === 'records.write')) {
      return error('This role cannot perform the requested action', 403);
    }
    // Keep the actor attached to every Store.put, including writes by bundled checks.
    return this.ctx.blockConcurrencyWhile(async () => {
      if (!this.activeMember(actor.id)) return error('Unauthorized', 401);
      if (!mcp && action.startsWith('members.')) return this.members(action, body!, actor);
      this.writing = { actor, action };
      try {
        return await super.fetch(request);
      } finally {
        this.writing = undefined;
      }
    });
  }
}
