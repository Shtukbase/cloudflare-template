// The part of the Model Context Protocol (MCP) we keep, revision 2026-07-28: what a request carries, what an answer
// looks like, and what a follower gives to the suite. Both sides use this file, so the names live once.
// Source of every rule: https://modelcontextprotocol.io/specification/2026-07-28 (read 2026-12-22).

export type Json = Record<string, unknown>;
export type Id = string | number;

/** The revision we keep, and the older ones that begin with an `initialize` handshake. */
export const VERSION = '2026-07-28';
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;

/** Keys of `_meta`: every request carries the first two, a server signs its answers with the last. */
export const META = {
  version: 'io.modelcontextprotocol/protocolVersion',
  capabilities: 'io.modelcontextprotocol/clientCapabilities',
  client: 'io.modelcontextprotocol/clientInfo',
  server: 'io.modelcontextprotocol/serverInfo',
} as const;

export const ERRORS = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internal: -32603,
  headerMismatch: -32020,
  missingCapability: -32021,
  unsupportedVersion: -32022,
} as const;

/** An error only a server of this revision answers with; a client that sees one never falls back to `initialize`. */
export const isModernError = (code: unknown): boolean =>
  code === ERRORS.headerMismatch || code === ERRORS.missingCapability || code === ERRORS.unsupportedVersion;

export type Message = { jsonrpc: '2.0'; id?: Id; method: string; params?: Json };
export type RpcError = { code: number; message: string; data?: Json };
export type Reply = { jsonrpc: '2.0'; id?: Id | null; result?: Json; error?: RpcError };

export type Tool = {
  name: string;
  title?: string;
  description?: string;
  inputSchema: Json;
  outputSchema?: Json;
  annotations?: { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  _meta?: Json;
};
export type Content = { type: string; [key: string]: unknown };
export type CallResult = { content: Content[]; isError?: boolean; structuredContent?: unknown; _meta?: Json };

let lastId = 0;

/** A request of this revision: it carries its own version and capabilities, because there is no handshake. */
export function request(method: string, params: Json = {}, options: { id?: Id; version?: string; client?: { name: string; version: string } } = {}): Message {
  return {
    jsonrpc: '2.0',
    id: options.id ?? ++lastId,
    method,
    params: {
      ...params,
      _meta: {
        [META.version]: options.version ?? VERSION,
        [META.capabilities]: {},
        ...(options.client ? { [META.client]: options.client } : {}),
        ...(params._meta as Json | undefined),
      },
    },
  };
}

const SENTINEL = /^=\?base64\?(.*)\?=$/s;

/** A text as an HTTP header value: plain when it is safe, otherwise in the Base64 form of the specification. */
export function toHeader(text: string): string {
  if (/^[\x21-\x7e]([\x20-\x7e\t]*[\x21-\x7e])?$/.test(text) && !SENTINEL.test(text)) return text;
  return `=?base64?${btoa(String.fromCharCode(...new TextEncoder().encode(text)))}?=`;
}

/** The text a header value stands for; throws when its Base64 is not whole. */
export function fromHeader(value: string): string {
  const coded = SENTINEL.exec(value);
  if (!coded) return value;
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(coded[1]!)) throw new Error(`${value} is not whole Base64`);
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(coded[1]!), (c) => c.charCodeAt(0)));
}

/** Which body field `Mcp-Name` repeats, by method. */
const NAMED: Record<string, string> = { 'tools/call': 'name', 'prompts/get': 'name', 'resources/read': 'uri' };
export const nameOf = (message: Message): string | undefined => {
  const value = message.params?.[NAMED[message.method] ?? ''];
  return typeof value === 'string' ? value : undefined;
};

export type HeaderParam = { header: string; path: string[]; type: string };

/** The parameters a tool wants repeated in `Mcp-Param-*` headers; throws when the schema breaks the rules for them. */
export function headerParams(schema: Json): HeaderParam[] {
  const found: HeaderParam[] = [];
  const walk = (node: unknown, path: string[], reachable: boolean) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, path, false));
    if (typeof node !== 'object' || node === null) return;
    const at = node as Json;
    if ('x-mcp-header' in at) {
      const header = at['x-mcp-header'];
      if (typeof header !== 'string' || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(header)) throw new Error(`x-mcp-header ${JSON.stringify(header)} is not a header name`);
      if (!reachable || path.length === 0) throw new Error(`x-mcp-header ${header} stands where no plain argument is`);
      if (!['string', 'integer', 'boolean'].includes(String(at.type))) throw new Error(`x-mcp-header ${header} is on a ${String(at.type)}; only string, integer and boolean are allowed`);
      if (found.some((f) => f.header.toLowerCase() === header.toLowerCase())) throw new Error(`x-mcp-header ${header} is used twice`);
      found.push({ header, path, type: String(at.type) });
    }
    for (const [key, value] of Object.entries(at)) {
      if (key === 'properties' && typeof value === 'object' && value !== null) {
        for (const [name, sub] of Object.entries(value as Json)) walk(sub, [...path, name], reachable);
      } else if (!['default', 'const', 'enum', 'examples'].includes(key)) walk(value, path, false);
    }
  };
  walk(schema, [], true);
  return found;
}

/** The value of one argument as text for its header; undefined when it is not there or is null. */
export function paramText(args: Json, path: string[]): string | undefined {
  let at: unknown = args;
  for (const step of path) at = typeof at === 'object' && at !== null ? (at as Json)[step] : undefined;
  return at === undefined || at === null ? undefined : String(at);
}

/** The headers a POST of this message carries. */
export function headersOf(message: Message, tool?: Pick<Tool, 'inputSchema'>): Record<string, string> {
  const name = nameOf(message);
  const args = (message.params?.arguments ?? {}) as Json;
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': String((message.params?._meta as Json | undefined)?.[META.version] ?? VERSION),
    'Mcp-Method': message.method,
    ...(name === undefined ? {} : { 'Mcp-Name': toHeader(name) }),
    ...Object.fromEntries((tool ? headerParams(tool.inputSchema) : []).flatMap(({ header, path }) => {
      const text = paramText(args, path);
      return text === undefined ? [] : [[`Mcp-Param-${header}`, toHeader(text)]];
    })),
  };
}

/** The answer to `id` in an HTTP response, whether it came as JSON or as a stream of events. */
export async function readReply(response: Response, id?: Id): Promise<Reply | null> {
  const type = response.headers.get('content-type')?.split(';')[0]!.trim().toLowerCase();
  if (type === 'application/json') return (await response.json().catch(() => null)) as Reply | null;
  if (type !== 'text/event-stream' || !response.body) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      text += done ? decoder.decode() + '\n\n' : decoder.decode(value, { stream: true });
      const events = text.split(/\r\n\r\n|\n\n|\r\r/);
      text = events.pop()!;
      for (const event of events) {
        const data = event.split(/\r\n|\n|\r/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
        if (!data) continue;
        const message = JSON.parse(data) as Reply & { method?: string };
        if (message.method === undefined && (id === undefined || message.id === id)) return message;
      }
      if (done) return null;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** What is wrong with a tool as the specification sees it; empty when nothing is. */
export function toolProblems(tool: unknown): string[] {
  if (!isObject(tool)) return ['a tool is not an object'];
  const at = `tool ${String(tool.name)}`;
  const problems: string[] = [];
  if (typeof tool.name !== 'string' || !/^[A-Za-z0-9_.-]{1,128}$/.test(tool.name)) problems.push(`${at}: the name is not 1 to 128 letters, digits, _, - or .`);
  if (typeof tool.description !== 'string' || !tool.description.trim()) problems.push(`${at}: no description, so a model cannot choose it`);
  if (!isObject(tool.inputSchema) || tool.inputSchema.type !== 'object') problems.push(`${at}: inputSchema is not a schema of an object`);
  else try { headerParams(tool.inputSchema); } catch (error) { problems.push(`${at}: ${(error as Error).message}`); }
  if (tool.outputSchema !== undefined && !isObject(tool.outputSchema)) problems.push(`${at}: outputSchema is not a schema`);
  return problems;
}

/** What is wrong with the result of a call. */
export function callProblems(result: unknown): string[] {
  if (!isObject(result)) return ['the result is not an object'];
  if (!Array.isArray(result.content)) return ['the result has no content'];
  const needs: Record<string, string[]> = { text: ['text'], image: ['data', 'mimeType'], audio: ['data', 'mimeType'], resource_link: ['uri', 'name'], resource: ['resource'] };
  return result.content.flatMap((part, i) => {
    const fields = isObject(part) ? needs[String(part.type)] : undefined;
    if (!fields) return [`content ${i} has the unknown type ${JSON.stringify(isObject(part) ? part.type : part)}`];
    return fields.filter((f) => (part as Json)[f] === undefined).map((f) => `content ${i} (${String((part as Json).type)}) has no ${f}`);
  });
}

/** One call for the suite: a real tool of the follower and arguments that are safe to send. */
export type SampleCall = { name: string; arguments: Json };

export type ServerSubject = {
  /** Over HTTP: the address, how to reach it (`fetch` when absent), and headers such as a sign-in. */
  http?: { url: string; fetch?: (request: Request) => Promise<Response>; headers?: Record<string, string> };
  /** Over standard streams: the command that starts the server. */
  stdio?: { command: string[]; cwd?: string; env?: Record<string, string> };
  /** A call that only reads and succeeds. */
  call: SampleCall;
  /** A call the tool itself refuses, such as an unknown record. */
  fails?: SampleCall;
};

export type Connection = {
  tools(): Promise<Tool[]>;
  call(name: string, args: Json): Promise<CallResult>;
  close?(): void | Promise<void>;
};
export type ClientSubject = { connect(url: string): Promise<Connection> };

/** What an adapter gives. Features: server, http, stdio, local, auth, legacy; client, client-legacy. */
export type McpSubject = { server?: ServerSubject; client?: ClientSubject };
