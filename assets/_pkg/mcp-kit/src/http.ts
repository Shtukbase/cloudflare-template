// The server over Streamable HTTP: one address that takes POST and answers with one JSON object. It checks the headers
// against the body, keeps pages from elsewhere out, and asks for a sign-in when `auth` is given.
import { ERRORS, type Message } from '../../std-mcp/src/index.ts';
import type { Server } from './server.ts';

export type Auth<Context> = {
  /** Who this token belongs to, or null when it is unknown, expired or made for another server. */
  check(token: string, request: Request): Promise<Context | null>;
  /** The addresses that issue tokens for this server. */
  servers: readonly string[];
  /** The least a client has to ask for. */
  scopes?: readonly string[];
};

export type HttpOptions<Context> = {
  /** Where the server is reached: `local` for this computer only, otherwise its public origin such as `https://hub.example.com`. */
  at: 'local' | string;
  /** The path of the endpoint; `/mcp` when absent. */
  path?: string;
  /** Pages of other origins that may call it. */
  origins?: readonly string[];
  /** The largest body, in bytes; 1 MiB when absent. */
  limit?: number;
} & (undefined extends Context ? { auth?: Auth<Context> } : { auth: Auth<Context> });

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/** HTTP status of a reply: the specification gives a status to every refusal of a request. */
export function statusOf(code: number | undefined, modern: boolean): number {
  if (code === undefined || !modern) return 200;
  if (code === ERRORS.methodNotFound) return 404;
  return code === ERRORS.internal ? 500 : 400;
}

/** Answers a body that was already read and allowed in: for a server that has its own sign-in and routes. */
export async function respond<Context>(server: Server<Context>, body: unknown, about: { context: Context; headers: Headers; signal?: AbortSignal }): Promise<Response> {
  const message = body as Message;
  const isMessage = typeof message === 'object' && message !== null && typeof message.method === 'string';
  if (isMessage && message.id !== undefined) {
    const problem = await server.headerProblem(message, about.headers, about.context);
    if (problem) return Response.json({ jsonrpc: '2.0', id: message.id, error: { code: ERRORS.headerMismatch, message: `Header mismatch: ${problem}` } }, { status: 400, headers: NO_STORE });
    const version = about.headers.get('MCP-Protocol-Version');
    if (version !== null && !server.versions.includes(version)) {
      const error = { code: ERRORS.unsupportedVersion, message: 'Unsupported protocol version', data: { supported: server.versions, requested: version } };
      return Response.json({ jsonrpc: '2.0', id: message.id, error }, { status: 400, headers: NO_STORE });
    }
  }
  const reply = await server.answer(body, about);
  if (reply === null) return new Response(null, { status: 202, headers: NO_STORE });
  return Response.json(reply, { status: statusOf(reply.error?.code, !isMessage || server.isModern(message, about.headers)), headers: NO_STORE });
}

async function read(request: Request, limit: number): Promise<{ body: unknown } | { status: number }> {
  if (request.headers.get('Content-Type')?.split(';')[0]!.trim().toLowerCase() !== 'application/json') return { status: 415 };
  if (Number(request.headers.get('Content-Length')) > limit) return { status: 413 };
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of request.body ?? []) {
    length += chunk.length;
    if (length > limit) return { status: 413 };
    chunks.push(chunk);
  }
  try {
    return { body: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await new Blob(chunks as BlobPart[]).arrayBuffer())) };
  } catch {
    return { status: 400 };
  }
}

/** A `fetch` handler for the endpoint and, with `auth`, for the document that says where to sign in. */
export function serveHttp<Context = undefined>(server: Server<Context>, options: HttpOptions<Context>) {
  const path = options.path ?? '/mcp';
  const metadataPath = `/.well-known/oauth-protected-resource${path}`;
  const auth = options.auth as Auth<Context> | undefined;
  const origins = new Set(options.origins);
  const empty = (status: number, headers = {}) => new Response(null, { status, headers: { ...NO_STORE, ...headers } });

  /** The origin this request may be answered at, or null when it came by a name or from a page we do not know. */
  function originOf(request: Request): string | null {
    const url = new URL(request.url);
    const host = request.headers.get('Host') ?? url.host;
    const home = options.at === 'local' ? (LOOPBACK.test(host) ? `${url.protocol}//${host}` : null) : new URL(options.at).origin;
    if (!home || (options.at !== 'local' && host.toLowerCase() !== new URL(home).host)) return null;
    const origin = request.headers.get('Origin');
    if (origin === null || origin === home || origins.has(origin)) return home;
    return options.at === 'local' && URL.canParse(origin) && LOOPBACK.test(new URL(origin).host) ? home : null;
  }

  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const home = originOf(request);
    if (!home) return empty(403);
    if (auth && url.pathname === metadataPath) {
      return Response.json({ resource: home + path, authorization_servers: auth.servers, ...(auth.scopes ? { scopes_supported: auth.scopes } : {}), bearer_methods_supported: ['header'] }, { headers: NO_STORE });
    }
    if (url.pathname !== path) return empty(404);
    let context = undefined as Context;
    if (auth) {
      const token = /^Bearer ([\w.~+/-]+=*)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
      const known = token ? await auth.check(token, request) : null;
      if (known === null) {
        const wrong = request.headers.has('Authorization') ? ', error="invalid_token"' : '';
        const scope = auth.scopes?.length ? `, scope="${auth.scopes.join(' ')}"` : '';
        return empty(401, { 'WWW-Authenticate': `Bearer resource_metadata="${home}${metadataPath}"${scope}${wrong}` });
      }
      context = known;
    }
    if (request.method !== 'POST') return empty(405, { Allow: 'POST' });
    const input = await read(request, options.limit ?? 1024 * 1024);
    if ('status' in input) {
      if (input.status !== 400) return empty(input.status);
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: ERRORS.parse, message: 'Parse error' } }, { status: 400, headers: NO_STORE });
    }
    return respond(server, input.body, { context, headers: request.headers, signal: request.signal });
  };
}
