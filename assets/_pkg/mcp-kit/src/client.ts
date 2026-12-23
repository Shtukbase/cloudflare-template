// An MCP client for tools: connects to somebody else's server over HTTP or by starting its command, finds out which
// revision it speaks, lists its tools and calls them. A new server is asked with `server/discover`; one that does not
// know it is an earlier one and is opened with `initialize`.
import {
  ERRORS, headersOf, headerParams, isModernError, LEGACY_VERSIONS, META, readReply, request, VERSION,
  type CallResult, type Json, type Message, type Reply, type Tool,
} from '../../std-mcp/src/index.ts';

export type ClientInfo = { name: string; version: string };
export type ConnectOptions = {
  /** How this client names itself to the server. */
  client: ClientInfo;
  /** The longest wait for one answer, in milliseconds; a minute when absent. */
  timeoutMs?: number;
  /** Told about a tool that is left out because its definition breaks the rules. */
  warn?(message: string): void;
};
export type HttpConnectOptions = ConnectOptions & {
  /** The token for `Authorization`, or a function that gives a fresh one. */
  token?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  fetch?: typeof fetch;
};
export type StdioConnectOptions = ConnectOptions & { cwd?: string; env?: Record<string, string>; onStderr?(text: string): void };

/** The server refused a request: `code` is its JSON-RPC code. */
export class McpRefused extends Error {
  readonly method: string;
  readonly code: number;
  readonly data?: Json;
  constructor(method: string, code: number, message: string, data?: Json) {
    super(`${method}: ${message}`);
    this.method = method;
    this.code = code;
    this.data = data;
  }
}
/** The server wants a sign-in; `metadata` is the address that says where, when the server names it. */
export class McpSignIn extends Error {
  readonly status: number;
  readonly metadata?: string;
  readonly scope?: string;
  constructor(status: number, metadata?: string, scope?: string) {
    super(status === 403 ? 'The server refused this account: its rights are not enough' : 'The server asks to sign in');
    this.status = status;
    this.metadata = metadata;
    this.scope = scope;
  }
}

export type McpClient = {
  /** The revision both sides speak. */
  version: string;
  server?: ClientInfo;
  instructions?: string;
  tools(): Promise<Tool[]>;
  call(name: string, args: Json, options?: { signal?: AbortSignal; meta?: Json }): Promise<CallResult>;
  close(): Promise<void>;
};

/** What a transport gives: `reply` is null when the server answered with something that is not a message. */
type Answer = { reply: Reply | null; status?: number };
type Transport = {
  send(message: Message, about: { modern: boolean; tool?: Tool; signal?: AbortSignal }): Promise<Answer>;
  notify(message: Message): Promise<void>;
  /** Called once after `initialize`, with the version both agreed on. */
  agreed(version: string): void;
  overHttp: boolean;
  close(): Promise<void>;
};

const MAX_PAGES = 1000;

async function open(transport: Transport, options: ConnectOptions): Promise<McpClient> {
  const info = { name: options.client.name, version: options.client.version };
  let modern = true;
  let version: string = VERSION;
  let nextId = 0;

  async function ask(method: string, params: Json, about: { tool?: Tool; signal?: AbortSignal } = {}): Promise<Json> {
    const message: Message = modern
      ? request(method, params, { id: ++nextId, version, client: info })
      : { jsonrpc: '2.0', id: ++nextId, method, params };
    const { reply, status } = await transport.send(message, { modern, ...about });
    if (reply?.error) throw new McpRefused(method, reply.error.code, reply.error.message, reply.error.data);
    if (!reply?.result) throw new Error(`${method}: the server gave no answer${status ? ` (HTTP ${status})` : ''}`);
    const { resultType } = reply.result;
    if (resultType === 'input_required') throw new Error(`${method}: the server asks for more input, which this client cannot give`);
    if (resultType !== undefined && resultType !== 'complete') throw new Error(`${method}: the server answered with the unknown result type ${JSON.stringify(resultType)}`);
    return reply.result;
  }

  async function discover(): Promise<Json | null> {
    const message = request('server/discover', {}, { id: ++nextId, client: info });
    const { reply } = await transport.send(message, { modern: true }).catch((error: unknown) => {
      if (error instanceof McpSignIn || transport.overHttp) throw error;
      return { reply: null }; // an earlier server on stdio may stay silent
    });
    if (reply?.result && Array.isArray(reply.result.supportedVersions)) return reply.result;
    if (reply?.error && isModernError(reply.error.code)) {
      if (reply.error.code !== ERRORS.unsupportedVersion) throw new McpRefused('server/discover', reply.error.code, reply.error.message, reply.error.data);
      return { supportedVersions: reply.error.data?.supported ?? [] };
    }
    return null;
  }

  let found: Json | null = null;
  try {
    found = await discover();
    const offered = found?.supportedVersions as string[] | undefined;
    const older = offered && !offered.includes(VERSION) ? LEGACY_VERSIONS.find((v) => offered.includes(v)) : undefined;
    if (offered && !offered.includes(VERSION) && !older) {
      throw new Error(`The server speaks MCP ${offered.join(', ') || 'versions it does not name'}; this client speaks ${[VERSION, ...LEGACY_VERSIONS].join(', ')}`);
    }
    if (!offered || older) {
      modern = false;
      found = await ask('initialize', { protocolVersion: older ?? LEGACY_VERSIONS[0], capabilities: {}, clientInfo: info });
      version = String(found.protocolVersion);
      if (!(LEGACY_VERSIONS as readonly string[]).includes(version)) throw new Error(`The server speaks MCP ${version}; this client speaks ${[VERSION, ...LEGACY_VERSIONS].join(', ')}`);
      transport.agreed(version);
      await transport.notify({ jsonrpc: '2.0', method: 'notifications/initialized' });
    }
  } catch (error) {
    await transport.close();
    throw error;
  }

  const known = new Map<string, Tool>();
  const named = (found?.serverInfo ?? (found?._meta as Json | undefined)?.[META.server]) as ClientInfo | undefined;

  async function tools(): Promise<Tool[]> {
    const list: Tool[] = [];
    let cursor: unknown;
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await ask('tools/list', cursor === undefined ? {} : { cursor });
      list.push(...((result.tools ?? []) as Tool[]));
      cursor = result.nextCursor;
      if (cursor === undefined || cursor === null) break;
    }
    known.clear();
    for (const tool of list) {
      try {
        if (transport.overHttp) headerParams(tool.inputSchema);
        known.set(tool.name, tool);
      } catch (error) {
        options.warn?.(`The tool ${tool.name} is left out: ${(error as Error).message}`);
      }
    }
    return [...known.values()];
  }

  return {
    version,
    ...(named ? { server: named } : {}),
    ...(typeof found?.instructions === 'string' ? { instructions: found.instructions } : {}),
    tools,
    async call(name, args, { signal, meta } = {}) {
      const params = { name, arguments: args, ...(meta ? { _meta: meta } : {}) };
      if (modern && transport.overHttp && !known.has(name)) await tools(); // its headers are named in its schema
      const again = async (error: unknown) => {
        if (!(error instanceof McpRefused) || error.code !== ERRORS.headerMismatch) throw error;
        await tools(); // the schema changed since it was read
        return ask('tools/call', params, { tool: known.get(name), signal });
      };
      return (await ask('tools/call', params, { tool: known.get(name), signal }).catch(again)) as CallResult;
    },
    close: () => transport.close(),
  };
}

/** Connects to a server at an address. */
export function connectHttp(url: string, options: HttpConnectOptions): Promise<McpClient> {
  const send = options.fetch ?? fetch;
  let session: string | null = null;
  let version: string | undefined;

  async function post(message: Message, headers: Record<string, string>, signal?: AbortSignal): Promise<Response> {
    const token = typeof options.token === 'function' ? await options.token() : options.token;
    const limit = AbortSignal.timeout(options.timeoutMs ?? 60_000);
    const response = await send(url, {
      method: 'POST',
      headers: { ...headers, ...options.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(session ? { 'Mcp-Session-Id': session } : {}) },
      body: JSON.stringify(message),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    if (response.status === 401 || (response.status === 403 && response.headers.has('WWW-Authenticate'))) {
      const challenge = response.headers.get('WWW-Authenticate') ?? '';
      await response.body?.cancel();
      const part = (name: string) => new RegExp(`${name}="([^"]+)"`).exec(challenge)?.[1];
      throw new McpSignIn(response.status, part('resource_metadata'), part('scope'));
    }
    return response;
  }
  const plain = () => ({ 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(version ? { 'MCP-Protocol-Version': version } : {}) });

  return open({
    overHttp: true,
    async send(message, { modern, tool, signal }) {
      const response = await post(message, modern ? headersOf(message, tool) : plain(), signal);
      session = response.headers.get('Mcp-Session-Id') ?? session;
      return { reply: await readReply(response, message.id), status: response.status };
    },
    async notify(message) {
      await (await post(message, plain())).body?.cancel();
    },
    agreed: (v) => { version = v; },
    async close() {
      if (!session) return;
      const headers = { ...plain(), 'Mcp-Session-Id': session, ...options.headers };
      session = null;
      await send(url, { method: 'DELETE', headers }).catch(() => {}); // the server forgets the session by itself too
    },
  }, options);
}

/** Starts a server by its command and talks to it over standard streams. */
export function connectStdio(command: string[], options: StdioConnectOptions): Promise<McpClient> {
  const child = Bun.spawn(command, { cwd: options.cwd, env: { ...process.env, ...options.env }, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' });
  const waiting = new Map<unknown, (reply: Reply | Error) => void>();
  let trouble = '';
  void (async () => {
    const decoder = new TextDecoder();
    for await (const chunk of child.stderr) {
      const text = decoder.decode(chunk, { stream: true });
      trouble = (trouble + text).slice(-500);
      options.onStderr?.(text);
    }
  })();
  void (async () => {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of child.stdout) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
      rest = lines.pop()!;
      for (const line of lines) {
        let reply: Reply & { method?: string };
        try { reply = JSON.parse(line); } catch { continue; }
        if (reply.method === undefined) waiting.get(reply.id)?.(reply);
      }
    }
    const code = await child.exited;
    for (const settle of waiting.values()) settle(new Error(`The server stopped (${code})${trouble ? `: ${trouble.trim()}` : ''}`));
  })();
  const write = (message: Message) => {
    try {
      child.stdin.write(`${JSON.stringify(message)}\n`);
      void Promise.resolve(child.stdin.flush()).catch(() => {});
    } catch {} // the server has stopped: its exit code settles whoever waits
  };
  const timeoutMs = options.timeoutMs ?? 60_000;

  return open({
    overHttp: false,
    send: (message, { signal }) => new Promise((resolve, reject) => {
      const wait = message.method === 'server/discover' ? Math.min(timeoutMs, 5000) : timeoutMs;
      const settle = (reply: Reply | Error) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', stop);
        waiting.delete(message.id);
        reply instanceof Error ? reject(reply) : resolve({ reply });
      };
      const give = (why: string) => {
        write({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: message.id, reason: why } });
        settle(new Error(`${message.method}: ${why}`));
      };
      const stop = () => give('cancelled');
      const timer = setTimeout(() => give(`no answer in ${wait / 1000} seconds`), wait);
      signal?.addEventListener('abort', stop, { once: true });
      waiting.set(message.id, settle);
      // A process that a signal ended has no exit code.
      const ended = child.exitCode ?? child.signalCode;
      if (ended !== null) return settle(new Error(`The server stopped (${ended})${trouble ? `: ${trouble.trim()}` : ''}`));
      if (signal?.aborted) return stop();
      write(message);
    }),
    notify: async (message) => write(message),
    agreed: () => {},
    async close() {
      try { await child.stdin.end(); } catch {} // it stopped before it read everything
      if (await Promise.race([child.exited.then(() => true), Bun.sleep(2000).then(() => false)])) return;
      child.kill();
      if (!(await Promise.race([child.exited.then(() => true), Bun.sleep(2000).then(() => false)]))) child.kill('SIGKILL');
    },
  }, options);
}
