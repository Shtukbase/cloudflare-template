// An MCP server for tools: one set of tools, answered the same way over HTTP, over standard streams and in a test. It
// speaks revision 2026-07-28 and, unless told otherwise, still answers clients of earlier revisions that begin with
// `initialize`. What it must do is written in std-mcp; nothing here keeps anything between two requests.
import {
  ERRORS, fromHeader, headerParams, LEGACY_VERSIONS, META, nameOf, paramText, VERSION,
  type CallResult, type Id, type Json, type Message, type Reply, type RpcError, type Tool,
} from '../../std-mcp/src/index.ts';

/** What a call gets besides its arguments: `signal` aborts when the client gives up; `context` is who signed in. */
export type Call<Context> = { signal: AbortSignal; context: Context; meta: Json };

export type Surface<Context = undefined> = {
  name: string;
  version: string;
  /** What a model should know before it picks a tool. */
  instructions?: string;
  /** All tools, or those this caller may see. Give them in the same order each time. */
  tools: readonly Tool[] | ((context: Context) => readonly Tool[] | Promise<readonly Tool[]>);
  /** Runs a tool. A thrown `McpError` refuses the request; any other error becomes a failed result the model reads. */
  call(name: string, args: Json, about: Call<Context>): Promise<CallResult>;
  /** How long a client may keep the list, in milliseconds; 0 when absent. */
  ttlMs?: number;
  /** May a shared cache keep the list? `private` when absent: a list may depend on who asks. */
  cacheScope?: 'public' | 'private';
  /** Earlier revisions to answer; `[]` for none. */
  legacy?: readonly string[];
};

export class McpError extends Error {
  readonly code: number;
  readonly data?: Json;
  constructor(code: number, message: string, data?: Json) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const metaOf = (message: Message): Json => (isObject(message.params?._meta) ? message.params._meta : {});
const NO_SIGNAL = new AbortController().signal;

/** The surface as a function from a message to its reply; `null` for a notification. */
export function createServer<Context = undefined>(surface: Surface<Context>) {
  const legacy = surface.legacy ?? LEGACY_VERSIONS;
  const versions = [VERSION, ...legacy];
  const info = { name: surface.name, version: surface.version };
  const toolsFor = async (context: Context) => (typeof surface.tools === 'function' ? surface.tools(context) : surface.tools);
  /** Is this a request of the kept revision? Over HTTP the header says so too, also when the body forgot to. */
  const isModern = (message: Message, headers?: Headers) =>
    metaOf(message)[META.version] !== undefined || legacy.length === 0 || message.method === 'server/discover' || headers?.get('MCP-Protocol-Version') === VERSION;

  async function run(message: Message, modern: boolean, context: Context, signal: AbortSignal): Promise<Json> {
    const params = message.params ?? {};
    const kept = modern ? { ttlMs: surface.ttlMs ?? 0, cacheScope: surface.cacheScope ?? 'private' } : {};
    if (modern) {
      const meta = metaOf(message);
      const asked = meta[META.version];
      if (typeof asked !== 'string' && message.method === 'initialize') throw new McpError(ERRORS.unsupportedVersion, `This server speaks ${versions.join(', ')} and has no initialize`, { supported: versions });
      if (typeof asked !== 'string') throw new McpError(ERRORS.invalidParams, `_meta has no ${META.version}`);
      if (asked !== VERSION) throw new McpError(ERRORS.unsupportedVersion, 'Unsupported protocol version', { supported: versions, requested: asked });
      if (!isObject(meta[META.capabilities])) throw new McpError(ERRORS.invalidParams, `_meta has no ${META.capabilities}`);
    }
    switch (message.method) {
      case 'server/discover':
        return { supportedVersions: versions, capabilities: { tools: {} }, ...(surface.instructions ? { instructions: surface.instructions } : {}), ...kept };
      case 'tools/list':
        return { tools: await toolsFor(context), ...kept };
      case 'tools/call': {
        const { name, arguments: args = {} } = params;
        if (!isObject(args)) throw new McpError(ERRORS.invalidParams, 'Expected an object for tool arguments');
        if (typeof name !== 'string' || !(await toolsFor(context)).some((t) => t.name === name)) throw new McpError(ERRORS.invalidParams, 'Unknown or missing tool name');
        try {
          return await surface.call(name, args, { signal, context, meta: metaOf(message) });
        } catch (error) {
          if (error instanceof McpError) throw error;
          return { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }] };
        }
      }
    }
    if (!modern && message.method === 'ping') return {};
    if (!modern && message.method === 'initialize') {
      const asked = params.protocolVersion;
      return {
        protocolVersion: typeof asked === 'string' && legacy.includes(asked) ? asked : legacy[0],
        capabilities: { tools: {} },
        serverInfo: info,
        ...(surface.instructions ? { instructions: surface.instructions } : {}),
      };
    }
    throw new McpError(ERRORS.methodNotFound, 'Method not found');
  }

  /** Answers one message. A body that is not a message, and a request without a usable id, are refused with a null id. */
  async function answer(body: unknown, about: { context: Context; signal?: AbortSignal; headers?: Headers }): Promise<Reply | null> {
    const refuse = (error: RpcError, id: Id | null = null): Reply => ({ jsonrpc: '2.0', id, error });
    if (!isObject(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string') return refuse({ code: ERRORS.invalidRequest, message: 'Invalid request' });
    if (body.id === undefined) return null;
    if (typeof body.id !== 'string' && typeof body.id !== 'number') return refuse({ code: ERRORS.invalidRequest, message: 'Invalid request ID' });
    const message = body as Message;
    const id = body.id;
    if (message.params !== undefined && !isObject(message.params)) return refuse({ code: ERRORS.invalidParams, message: 'Expected an object for params' }, id);
    const modern = isModern(message, about.headers);
    try {
      const result = await run(message, modern, about.context, about.signal ?? NO_SIGNAL);
      if (!modern) return { jsonrpc: '2.0', id, result };
      return { jsonrpc: '2.0', id, result: { resultType: 'complete', ...result, _meta: { [META.server]: info, ...(result._meta as Json | undefined) } } };
    } catch (error) {
      if (error instanceof McpError) return refuse({ code: error.code, message: error.message, ...(error.data ? { data: error.data } : {}) }, id);
      return refuse({ code: ERRORS.internal, message: 'Internal error' }, id);
    }
  }

  /** Why the HTTP headers do not fit the body, or undefined when they do. Earlier revisions have no such headers. */
  async function headerProblem(message: Message, headers: Headers, context: Context): Promise<string | undefined> {
    if (metaOf(message)[META.version] === undefined) return undefined; // an earlier revision, or refused for its _meta
    const compare = (header: string, value: unknown): string | undefined => {
      const got = headers.get(header);
      if (got === null) return value === undefined ? undefined : `${header} is missing`;
      let read: string;
      try { read = header === 'MCP-Protocol-Version' || header === 'Mcp-Method' ? got : fromHeader(got); } catch { return `${header} cannot be read`; }
      if (value !== undefined && typeof value !== 'string' && Number(read) === value) return undefined;
      return read === (value === undefined ? undefined : String(value)) ? undefined : `${header} is '${got}', the body says '${String(value)}'`;
    };
    const plain = compare('MCP-Protocol-Version', metaOf(message)[META.version]) ?? compare('Mcp-Method', message.method) ?? compare('Mcp-Name', nameOf(message));
    if (plain || message.method !== 'tools/call') return plain;
    const tool = (await toolsFor(context)).find((t) => t.name === message.params?.name);
    const args = message.params?.arguments;
    if (!tool || !isObject(args)) return undefined;
    for (const { header, path, type } of headerParams(tool.inputSchema)) {
      const text = paramText(args, path);
      const problem = compare(`Mcp-Param-${header}`, text === undefined ? undefined : type === 'integer' ? Number(text) : text);
      if (problem) return problem;
    }
    return undefined;
  }

  return { surface, versions, isModern, answer, headerProblem };
}

export type Server<Context = undefined> = ReturnType<typeof createServer<Context>>;
