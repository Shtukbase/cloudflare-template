// Two small servers a client is tried on: one of the kept revision that refuses everything the specification refuses,
// and one of an earlier revision that knows only `initialize`. `modernServer` also shows the suite catching a server
// that breaks a rule: `breaks` names what it does wrong. Not a server to run for people.
import { ERRORS, fromHeader, headerParams, META, nameOf, paramText, VERSION, type Json, type Message, type Reply } from '../src/index.ts';

export type Seen = { method: string; headers: Record<string, string>; refused?: string };
export type Breaks = 'discover' | 'cache' | 'version' | 'capabilities' | 'order' | 'names' | 'result-type' | 'unknown-tool' | 'tool-error'
  | 'statuses' | 'headers' | 'encoded-name' | 'origin' | 'challenge' | 'token-in-address' | 'metadata';
export type ModernOptions = { versions?: string[]; pages?: boolean; stream?: boolean; badTool?: boolean; resultType?: string; token?: string; breaks?: Breaks };

const text = { type: 'string' } as const;
const TOOLS = [
  { name: 'echo', description: 'Says the text again.', inputSchema: { type: 'object', properties: { text, region: { type: 'string', 'x-mcp-header': 'Region' } }, required: ['text'] } },
  { name: 'fail', description: 'Always fails.', inputSchema: { type: 'object', additionalProperties: false } },
  { name: 'zurück', description: 'Says the text backwards.', inputSchema: { type: 'object', properties: { text } } },
];
const BAD_TOOL = { name: 'bad-header', description: 'Marked wrongly.', inputSchema: { type: 'object', properties: { ratio: { type: 'number', 'x-mcp-header': 'Ratio' } } } };

function run(name: string, args: Json) {
  if (name === 'fail') return { isError: true, content: [{ type: 'text', text: 'This tool always fails.' }] };
  const said = String(args.text ?? '');
  return { content: [{ type: 'text', text: name === 'echo' ? said : [...said].reverse().join('') }] };
}

class Refusal extends Error {
  constructor(readonly status: number, readonly code: number, message: string, readonly data?: Json) { super(message); }
}

const plain = (header: string) => {
  try { return fromHeader(header); } catch { return undefined; }
};

export function modernServer(options: ModernOptions = {}) {
  const { breaks } = options;
  const versions = options.versions ?? [VERSION];
  const seen: Seen[] = [];
  let lists = 0;

  function answer(message: Message, headers: Headers): Json {
    const meta = (message.params?._meta ?? {}) as Json;
    const version = meta[META.version];
    if (version === undefined) throw new Refusal(400, ERRORS.invalidParams, `_meta has no ${META.version}`);
    if (breaks !== 'headers') {
      const name = nameOf(message);
      const repeated = { 'MCP-Protocol-Version': version, 'Mcp-Method': message.method, 'Mcp-Name': name };
      for (const [header, value] of Object.entries(repeated)) {
        const got = headers.get(header);
        if (value === undefined && got === null) continue;
        const read = got !== null && header === 'Mcp-Name' && breaks !== 'encoded-name' ? plain(got) : got;
        if (read !== value) throw new Refusal(400, ERRORS.headerMismatch, `${header} is ${got}, the body says ${String(value)}`);
      }
    }
    if (typeof version !== 'string') throw new Refusal(400, ERRORS.invalidParams, `_meta has no ${META.version}`);
    if (!versions.includes(version) && breaks !== 'version') {
      throw new Refusal(400, ERRORS.unsupportedVersion, 'Unsupported protocol version', { supported: versions, requested: version });
    }
    if (typeof meta[META.capabilities] !== 'object' && breaks !== 'capabilities') throw new Refusal(400, ERRORS.invalidParams, `_meta has no ${META.capabilities}`);
    const kept = breaks === 'cache' ? {} : { ttlMs: 0, cacheScope: 'private' };
    const sign = { _meta: { [META.server]: { name: 'std-mcp-example', version: '0.1.0' } } };
    switch (message.method) {
      case 'server/discover':
        return { resultType: 'complete', supportedVersions: versions, capabilities: breaks === 'discover' ? {} : { tools: {} }, ...kept, ...sign };
      case 'tools/list': {
        const tools = [...(options.badTool ? [BAD_TOOL] : []), ...(options.pages ? TOOLS : TOOLS.slice(0, 2))];
        if (breaks === 'order' && lists++ % 2) tools.reverse();
        if (breaks === 'names') tools.push(tools[0]!);
        const start = Number(message.params?.cursor ?? 0);
        const page = options.pages ? tools.slice(start, start + 1) : tools;
        return { resultType: 'complete', tools: page, ...(options.pages && start + 1 < tools.length ? { nextCursor: String(start + 1) } : {}), ...kept, ...sign };
      }
      case 'tools/call': {
        const { name, arguments: args = {} } = message.params as { name?: string; arguments?: unknown };
        const tool = TOOLS.find((t) => t.name === name);
        if (!tool && breaks === 'unknown-tool') return { resultType: 'complete', isError: true, content: [{ type: 'text', text: 'Unknown tool' }] };
        if (!tool) throw new Refusal(400, ERRORS.invalidParams, `Unknown tool: ${name}`);
        if (typeof args !== 'object' || args === null || Array.isArray(args)) throw new Refusal(400, ERRORS.invalidParams, 'arguments is not an object');
        for (const { header, path } of breaks === 'headers' ? [] : headerParams(tool.inputSchema)) {
          const got = headers.get(`Mcp-Param-${header}`);
          if ((got === null ? undefined : plain(got)) !== paramText(args as Json, path)) throw new Refusal(400, ERRORS.headerMismatch, `Mcp-Param-${header} is ${got}`);
        }
        const done = run(tool.name, args as Json);
        if (breaks === 'tool-error') delete (done as Json).isError;
        return { ...(breaks === 'result-type' ? {} : { resultType: options.resultType ?? 'complete' }), ...done, ...sign };
      }
      default:
        throw new Refusal(404, ERRORS.methodNotFound, `Method not found: ${message.method}`);
    }
  }

  async function serve(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (options.token) {
      const metadata = '/.well-known/oauth-protected-resource/mcp';
      if (url.pathname === metadata) {
        return Response.json({ resource: `${url.origin}/mcp`, ...(breaks === 'metadata' ? {} : { authorization_servers: [url.origin] }) });
      }
      const inAddress = breaks === 'token-in-address' && url.searchParams.get('access_token') === options.token;
      if (request.headers.get('Authorization') !== `Bearer ${options.token}` && !inAddress) {
        return new Response(null, { status: 401, headers: { 'WWW-Authenticate': breaks === 'challenge' ? 'Bearer' : `Bearer resource_metadata="${url.origin}${metadata}"` } });
      }
    }
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const loopback = (host: string | null) => host === null || /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    const origin = request.headers.get('Origin');
    if (breaks !== 'origin' && !(loopback(request.headers.get('Host')) && loopback(origin && new URL(origin).host))) return new Response(null, { status: 403 });

    const message = (await request.json()) as Message;
    const entry: Seen = { method: message.method, headers: Object.fromEntries(request.headers) };
    seen.push(entry);
    if (message.id === undefined) return new Response(null, { status: 202 });
    const reply = (body: Partial<Reply>, status = 200) => Response.json({ jsonrpc: '2.0', id: message.id, ...body }, { status });
    try {
      const result = answer(message, request.headers);
      if (!options.stream || message.method !== 'tools/call') return reply({ result });
      const events = [{ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: 1, progress: 1 } }, { jsonrpc: '2.0', id: message.id, result }];
      return new Response(`: keep-alive\n\n${events.map((e) => `event: message\ndata: ${JSON.stringify(e)}\n\n`).join('')}`, { headers: { 'Content-Type': 'text/event-stream' } });
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      entry.refused = error.message;
      return reply({ error: { code: error.code, message: error.message, ...(error.data ? { data: error.data } : {}) } }, breaks === 'statuses' ? 200 : error.status);
    }
  }
  return { seen, fetch: serve };
}

/** A server of revision 2025-11-25 with a session; `answer` is how it meets a request it does not know. */
export function legacyServer(options: { answer: '400' | '200' | '404' }) {
  const seen: Seen[] = [];
  const session = 'session-1';
  let ready = false;
  async function serve(request: Request): Promise<Response> {
    if (request.method === 'DELETE') return new Response(null, { status: 200 });
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const message = (await request.json()) as Message;
    const entry: Seen = { method: message.method, headers: Object.fromEntries(request.headers) };
    seen.push(entry);
    const reply = (body: Partial<Reply>, status = 200, headers = {}) => Response.json({ jsonrpc: '2.0', id: message.id ?? null, ...body }, { status, headers });
    if (message.method === 'initialize') {
      return reply({ result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'earlier', version: '1.0.0' } } }, 200, { 'Mcp-Session-Id': session });
    }
    if (request.headers.get('Mcp-Session-Id') !== session) {
      entry.refused = 'no session';
      if (options.answer === '400') return new Response('Bad Request: no session', { status: 400 });
      if (options.answer === '404') return new Response(null, { status: 404 });
      return reply({ error: { code: ERRORS.methodNotFound, message: 'Method not found' } });
    }
    if (request.headers.get('MCP-Protocol-Version') !== '2025-11-25') {
      entry.refused = `MCP-Protocol-Version is ${request.headers.get('MCP-Protocol-Version')}`;
      return new Response(null, { status: 400 });
    }
    if (message.method === 'notifications/initialized') ready = true;
    if (message.id === undefined) return new Response(null, { status: 202 });
    if (!ready) {
      entry.refused = 'not initialized';
      return reply({ error: { code: ERRORS.invalidRequest, message: 'Not initialized' } }, 400);
    }
    if (message.method === 'tools/list') return reply({ result: { tools: TOOLS } });
    if (message.method === 'tools/call') return reply({ result: run(String(message.params?.name), (message.params?.arguments ?? {}) as Json) });
    return reply({ error: { code: ERRORS.methodNotFound, message: 'Method not found' } });
  }
  return { seen, fetch: serve };
}
