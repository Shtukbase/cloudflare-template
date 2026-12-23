// The conformance suite of std-mcp (package format 1, checks.md section 4). A follower is a server, a client or both,
// and lists what it is in `features` of conformance/std-mcp.adapter.ts; the runner is std-contract's. The cases send
// what the specification of 2026-07-28 allows and refuses; the servers a client is tried on are in servers.ts.
import {
  callProblems, ERRORS, fromHeader, headersOf, LEGACY_VERSIONS, META, readReply, request, toolProblems, VERSION,
  type Id, type Json, type McpSubject, type Message, type Reply, type ServerSubject, type Tool,
} from '../src/index.ts';
import { legacyServer, modernServer, type Seen } from './servers.ts';

type Case = { id: string; norm: string; expects: string; band?: 'missing' | 'fallbacks'; needs?: string; run(subject: McpSubject, env: { tmp: string; target: string }): void | Promise<void> };

const say = (value: unknown) => JSON.stringify(value)?.slice(0, 300) ?? String(value);
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

type Line = { send(message: Message): Promise<Reply>; close(): Promise<void> };

/** POSTs a message the way a client of this revision does; `change` breaks it on purpose. */
async function post(http: NonNullable<ServerSubject['http']>, message: Message, change: { headers?: Record<string, string | null>; method?: string; path?: string } = {}) {
  const headers = new Headers({ ...headersOf(message), ...http.headers });
  for (const [name, value] of Object.entries(change.headers ?? {})) value === null ? headers.delete(name) : headers.set(name, value);
  const method = change.method ?? 'POST';
  const url = change.path === undefined ? http.url : new URL(change.path, http.url).href;
  return (http.fetch ?? fetch)(new Request(url, { method, headers, ...(method === 'POST' ? { body: JSON.stringify(message) } : {}) }));
}

async function overHttp(server: ServerSubject): Promise<Line> {
  return {
    async send(message) {
      const reply = await readReply(await post(server.http!, message), message.id);
      check(reply, `${message.method} got no JSON-RPC answer over HTTP`);
      return reply;
    },
    async close() {},
  };
}

/** Starts the server's command and keeps every line it writes to stdout. */
function overStdio(server: ServerSubject) {
  const { command, cwd, env } = server.stdio!;
  const child = Bun.spawn(command, { cwd, env: { ...process.env, ...env }, stdin: 'pipe', stdout: 'pipe', stderr: 'ignore' });
  const lines: string[] = [];
  const waiting = new Map<Id, { answered(reply: Reply): void; stopped(): void }>();
  const reading = (async () => {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of child.stdout) {
      const parts = (rest + decoder.decode(chunk, { stream: true })).split('\n');
      rest = parts.pop()!;
      for (const line of parts) {
        lines.push(line);
        try {
          const reply = JSON.parse(line) as Reply;
          if (reply.id !== undefined && reply.id !== null) waiting.get(reply.id)?.answered(reply);
        } catch { /* the case `stdio.lines` reports it */ }
      }
    }
    if (rest) lines.push(rest);
    for (const { stopped } of waiting.values()) stopped();
  })();
  const write = (text: string) => {
    try {
      child.stdin.write(text);
      void Promise.resolve(child.stdin.flush()).catch(() => {});
    } catch { /* the server stopped: `send` says so */ }
  };
  return {
    lines, write, child, reading,
    send: (message: Message) => new Promise<Reply>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${message.method} got no answer over stdio in 10 seconds`)), 10_000);
      const stopped = () => { clearTimeout(timer); reject(new Error(`the server stopped before it answered ${message.method}; its output was ${say(lines.join('\n'))}`)); };
      waiting.set(message.id!, { answered(reply) { clearTimeout(timer); resolve(reply); }, stopped });
      if (child.exitCode !== null) return stopped();
      write(`${JSON.stringify(message)}\n`);
    }),
    async close() {
      try { await child.stdin.end(); } catch { /* it stopped by itself */ }
      const ended = await Promise.race([child.exited.then(() => true), Bun.sleep(5000).then(() => false)]);
      if (!ended) child.kill();
      await reading;
      check(ended, 'the server still runs 5 seconds after its input was closed');
    },
  };
}

/** Runs the same work over every transport the server has: a rule about messages does not depend on the road. */
async function each(subject: McpSubject, work: (line: Line, road: string) => Promise<void>) {
  const server = subject.server!;
  for (const [road, open] of [['HTTP', server.http && overHttp], ['stdio', server.stdio && overStdio]] as const) {
    if (!open) continue;
    const line = await open(server);
    try {
      await work(line, road);
    } finally {
      await line.close();
    }
  }
}

const result = (reply: Reply, method: string): Json => {
  check(reply.jsonrpc === '2.0', `${method}: the answer is not JSON-RPC 2.0: ${say(reply)}`);
  check(reply.result && !reply.error, `${method}: expected a result, got ${say(reply.error ?? reply)}`);
  return reply.result;
};
const refused = (reply: Reply, code: number, what: string) => {
  check(reply.error, `${what} was answered with a result: ${say(reply.result)}`);
  check(reply.error.code === code, `${what}: expected the error ${code}, got ${say(reply.error)}`);
  return reply.error;
};
const cacheable = (r: Json, method: string) => {
  check(r.resultType === 'complete', `${method}: resultType is ${say(r.resultType)}, not "complete"`);
  check(Number.isInteger(r.ttlMs) && (r.ttlMs as number) >= 0, `${method}: ttlMs is ${say(r.ttlMs)}; a client cannot tell how long to keep the answer`);
  check(r.cacheScope === 'public' || r.cacheScope === 'private', `${method}: cacheScope is ${say(r.cacheScope)}, not "public" or "private"`);
};
async function listAll(line: Line): Promise<Tool[]> {
  const tools: Tool[] = [];
  let cursor: unknown;
  for (let page = 0; page < 100; page++) {
    const r = result(await line.send(request('tools/list', cursor === undefined ? {} : { cursor })), 'tools/list');
    cacheable(r, 'tools/list');
    check(Array.isArray(r.tools), `tools/list: no list of tools: ${say(r)}`);
    tools.push(...(r.tools as Tool[]));
    cursor = r.nextCursor;
    if (cursor === undefined) return tools;
  }
  throw new Error('tools/list: 100 pages and no end');
}
const wrong = (message: Message, change: (meta: Json) => void): Message => {
  const copy = structuredClone(message);
  change(copy.params!._meta as Json);
  return copy;
};

async function status(response: Response, expected: number, what: string, code?: number) {
  const reply = await readReply(response);
  check(response.status === expected, `${what}: expected HTTP ${expected}, got ${response.status}`);
  if (code !== undefined) check(reply?.error?.code === code, `${what}: expected the error ${code}, got ${say(reply?.error)}`);
}

/** Runs a client of ours against one of the servers of this suite, on a port of its own. */
async function against(server: { fetch(request: Request): Response | Promise<Response>; seen: Seen[] }, work: (url: string, seen: Seen[]) => Promise<void>) {
  const host = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (r) => server.fetch(r) });
  try {
    await work(`http://127.0.0.1:${host.port}/mcp`, server.seen);
  } finally {
    host.stop(true);
  }
}

export const cases: Case[] = [
  {
    id: 'mcp.role',
    norm: 'MCP-R01',
    expects: 'the adapter gives a server with a road to it, or a client',
    run({ server, client }) {
      check(server || client, 'the adapter gives neither a server nor a client');
      if (server) check(server.http || server.stdio, 'the server has neither an address nor a command');
    },
  },
  {
    id: 'server.discover',
    norm: 'MCP-R01',
    needs: 'server',
    expects: 'server/discover names the versions the server speaks, its tools capability and its name',
    run: (s) => each(s, async (line) => {
      const r = result(await line.send(request('server/discover')), 'server/discover');
      cacheable(r, 'server/discover');
      check(Array.isArray(r.supportedVersions) && r.supportedVersions.includes(VERSION), `server/discover: supportedVersions is ${say(r.supportedVersions)}, without ${VERSION}`);
      check((r.capabilities as Json | undefined)?.tools, `server/discover: no tools in capabilities ${say(r.capabilities)}`);
      const info = (r._meta as Json | undefined)?.[META.server] as Json | undefined;
      check(typeof info?.name === 'string' && typeof info.version === 'string', `server/discover: _meta does not name the server: ${say(r._meta)}`);
    }),
  },
  {
    id: 'server.unknown-version-refused',
    norm: 'MCP-R02',
    needs: 'server',
    expects: 'a version the server does not speak is refused with -32022 and the versions it does speak',
    run: (s) => each(s, async (line) => {
      const error = refused(await line.send(request('tools/list', {}, { version: '1900-01-01' })), ERRORS.unsupportedVersion, 'the version 1900-01-01');
      check(Array.isArray(error.data?.supported) && error.data.supported.includes(VERSION), `the refusal does not name the supported versions: ${say(error)}`);
      check(error.data.requested === '1900-01-01', `the refusal does not repeat the version asked for: ${say(error)}`);
    }),
  },
  {
    id: 'server.capabilities-missing-refused',
    norm: 'MCP-R03',
    needs: 'server',
    expects: 'a request without its capabilities is refused with -32602: nothing is remembered from an earlier one',
    run: (s) => each(s, async (line) => {
      result(await line.send(request('tools/list')), 'tools/list');
      refused(await line.send(wrong(request('tools/list'), (meta) => { delete meta[META.capabilities]; })), ERRORS.invalidParams, 'a request without clientCapabilities');
    }),
  },
  {
    id: 'server.tools-list',
    norm: 'MCP-R04',
    needs: 'server',
    expects: 'tools/list gives whole tools with unique names, in the same order each time, and says how long to keep them',
    run: (s) => each(s, async (line) => {
      const tools = await listAll(line);
      const problems = tools.flatMap(toolProblems);
      check(problems.length === 0, problems.join('; '));
      const names = tools.map((t) => t.name);
      check(new Set(names).size === names.length, `a tool name is used twice: ${say(names)}`);
      check(names.includes(s.server!.call.name), `the tool ${s.server!.call.name} of the sample call is not in the list`);
      check(say(names) === say((await listAll(line)).map((t) => t.name)), 'two lists in a row have a different order');
    }),
  },
  {
    id: 'server.call',
    norm: 'MCP-R05',
    needs: 'server',
    expects: 'tools/call answers with content, resultType "complete" and the id of the request, a text id included',
    run: (s) => each(s, async (line) => {
      const reply = await line.send(request('tools/call', { ...s.server!.call }, { id: 'call-1' }));
      check(reply.id === 'call-1', `the answer has the id ${say(reply.id)}, not "call-1"`);
      const r = result(reply, 'tools/call');
      check(r.resultType === 'complete', `tools/call: resultType is ${say(r.resultType)}, not "complete"`);
      check(r.isError !== true, `the sample call failed: ${say(r.content)}`);
      const problems = callProblems(r);
      check(problems.length === 0, problems.join('; '));
      const tool = (await listAll(line)).find((t) => t.name === s.server!.call.name);
      if (tool?.outputSchema) check(r.structuredContent !== undefined, 'the tool promises an outputSchema and gives no structuredContent');
    }),
  },
  {
    id: 'server.call-failed',
    norm: 'MCP-R05',
    needs: 'server',
    expects: 'what the tool itself refuses comes back as a result with isError, so the model can read it and try again',
    run: (s) => each(s, async (line) => {
      if (!s.server!.fails) return;
      const r = result(await line.send(request('tools/call', { ...s.server!.fails })), 'tools/call that fails');
      check(r.isError === true, `the failed call is not marked: ${say(r)}`);
      check(r.resultType === 'complete', `a failed call: resultType is ${say(r.resultType)}, not "complete"`);
      const problems = callProblems(r);
      check(problems.length === 0 && (r.content as unknown[]).length > 0, problems.join('; ') || 'the failed call does not say what went wrong');
    }),
  },
  {
    id: 'server.call-refused',
    norm: 'MCP-R05',
    needs: 'server',
    expects: 'an unknown tool and arguments that are not an object are refused with -32602, an unknown method with -32601',
    run: (s) => each(s, async (line) => {
      refused(await line.send(request('tools/call', { name: 'no-such-tool', arguments: {} })), ERRORS.invalidParams, 'an unknown tool');
      refused(await line.send(request('tools/call', { name: s.server!.call.name, arguments: ['x'] })), ERRORS.invalidParams, 'arguments that are a list');
      refused(await line.send(request('no/such-method')), ERRORS.methodNotFound, 'an unknown method');
    }),
  },
  {
    id: 'http.statuses',
    norm: 'MCP-R06',
    needs: 'http',
    expects: 'over HTTP a refusal has its status: 400 for a version or a broken request, 404 for a method, 405 for GET and DELETE, 202 for a notification',
    async run({ server }) {
      const http = server!.http!;
      await status(await post(http, request('tools/list', {}, { version: '1900-01-01' })), 400, 'an unknown version', ERRORS.unsupportedVersion);
      await status(await post(http, wrong(request('tools/list'), (meta) => { delete meta[META.capabilities]; })), 400, 'a request without capabilities', ERRORS.invalidParams);
      const bare = request('tools/list');
      delete bare.params;
      await status(await post(http, bare, { headers: { 'MCP-Protocol-Version': VERSION } }), 400, 'a request of this revision without _meta', ERRORS.invalidParams);
      await status(await post(http, request('no/such-method')), 404, 'an unknown method', ERRORS.methodNotFound);
      await status(await post(http, request('tools/list'), { method: 'GET' }), 405, 'a GET');
      await status(await post(http, request('tools/list'), { method: 'DELETE' }), 405, 'a DELETE');
      const { id: _, ...notification } = request('notifications/cancelled', { requestId: 1 });
      const accepted = await post(http, notification as Message);
      check(accepted.status === 202 && (await accepted.text()) === '', `a notification: expected 202 with an empty body, got ${accepted.status}`);
    },
  },
  {
    id: 'http.headers-refused',
    norm: 'MCP-R06',
    needs: 'http',
    expects: 'a header that is missing or says something else than the body is refused with 400 and -32020',
    async run({ server }) {
      const http = server!.http!;
      const call = request('tools/call', { ...server!.call });
      const broken: Record<string, Record<string, string | null>> = {
        'no MCP-Protocol-Version': { 'MCP-Protocol-Version': null },
        'another MCP-Protocol-Version': { 'MCP-Protocol-Version': LEGACY_VERSIONS[0] },
        'no Mcp-Method': { 'Mcp-Method': null },
        'another Mcp-Method': { 'Mcp-Method': 'tools/list' },
        'no Mcp-Name': { 'Mcp-Name': null },
        'another Mcp-Name': { 'Mcp-Name': 'another-tool' },
        'a Mcp-Name whose Base64 is cut off': { 'Mcp-Name': `=?base64?${btoa(server!.call.name).slice(0, -1)}?=` },
      };
      for (const [what, headers] of Object.entries(broken)) await status(await post(http, call, { headers }), 400, what, ERRORS.headerMismatch);
    },
  },
  {
    id: 'http.name-encoded',
    norm: 'MCP-R06',
    needs: 'http',
    expects: 'Mcp-Name in its Base64 form is read before it is compared with the body',
    async run({ server }) {
      const encoded = `=?base64?${btoa(server!.call.name)}?=`;
      const response = await post(server!.http!, request('tools/call', { ...server!.call }), { headers: { 'Mcp-Name': encoded } });
      check(response.status === 200, `Mcp-Name: ${encoded} got HTTP ${response.status}`);
      result((await readReply(response))!, 'tools/call with an encoded name');
    },
  },
  {
    id: 'http.foreign-origin-refused',
    norm: 'MCP-R07',
    needs: 'local',
    expects: 'a server on this computer refuses a page from elsewhere, by its Origin and by its Host, with 403',
    async run({ server }) {
      const http = server!.http!;
      await status(await post(http, request('tools/list'), { headers: { Origin: 'https://evil.example' } }), 403, 'the Origin https://evil.example');
      const { port } = new URL(http.url);
      const evil = `evil.example:${port}`;
      await status(await post(http, request('tools/list'), { headers: { Host: evil, Origin: `http://${evil}` } }), 403, `the Host ${evil}, a rebound name`);
    },
  },
  {
    id: 'stdio.lines',
    norm: 'MCP-R08',
    needs: 'stdio',
    expects: 'over stdio every line of stdout is one message, a line that is not JSON gets an error, and the server ends with its input',
    async run({ server }) {
      const line = overStdio(server!);
      try {
        line.write('not json\n\n');
        await Promise.all([line.send(request('tools/list')), line.send(request('server/discover'))]);
      } finally {
        await line.close();
      }
      for (const text of line.lines) {
        let message: Reply;
        try { message = JSON.parse(text) as Reply; } catch { throw new Error(`stdout has a line that is not a message: ${say(text)}`); }
        check(message.jsonrpc === '2.0', `stdout has a line that is not JSON-RPC: ${say(text)}`);
      }
      check(line.lines.some((l) => (JSON.parse(l) as Reply).error?.code === ERRORS.parse), 'a line that is not JSON got no parse error');
    },
  },
  {
    id: 'auth.no-token-refused',
    norm: 'MCP-R09',
    needs: 'auth',
    expects: 'without a token, with a wrong one and with one in the address the server answers 401 and says where to sign in',
    async run({ server }) {
      const http = server!.http!;
      const token = /^Bearer (.+)$/i.exec(new Headers(http.headers).get('Authorization') ?? '')?.[1];
      check(token, 'the adapter gives no Authorization header to compare with');
      const url = new URL(http.url);
      url.searchParams.set('access_token', token);
      const attempts: [string, Parameters<typeof post>[2]][] = [
        ['no token', { headers: { Authorization: null } }],
        ['a wrong token', { headers: { Authorization: `Bearer ${token.split('').reverse().join('')}x` } }],
        ['a token in the address', { headers: { Authorization: null }, path: url.href }],
      ];
      for (const [what, change] of attempts) {
        const response = await post(http, request('tools/list'), change);
        check(response.status === 401, `${what}: expected HTTP 401, got ${response.status}`);
        const challenge = response.headers.get('WWW-Authenticate') ?? '';
        check(/^Bearer /i.test(challenge) && /resource_metadata="https?:[^"]+"/.test(challenge), `${what}: WWW-Authenticate does not name resource_metadata: ${say(challenge)}`);
        await response.body?.cancel();
      }
    },
  },
  {
    id: 'auth.metadata',
    norm: 'MCP-R09',
    needs: 'auth',
    expects: 'the address in the refusal opens without a token and names this server and who issues its tokens',
    async run({ server }) {
      const http = server!.http!;
      const challenge = (await post(http, request('tools/list'), { headers: { Authorization: null } })).headers.get('WWW-Authenticate') ?? '';
      const at = /resource_metadata="([^"]+)"/.exec(challenge)?.[1];
      check(at, `WWW-Authenticate does not name resource_metadata: ${say(challenge)}`);
      const response = await (http.fetch ?? fetch)(new Request(at));
      check(response.status === 200, `${at} answers HTTP ${response.status}`);
      const metadata = (await response.json()) as Json;
      check(typeof metadata.resource === 'string' && new URL(http.url).href.startsWith(new URL(metadata.resource).href), `resource ${say(metadata.resource)} is not the address of the server`);
      check(Array.isArray(metadata.authorization_servers) && metadata.authorization_servers.length > 0, 'no authorization_servers: a client cannot find where to sign in');
    },
  },
  {
    id: 'legacy.initialize',
    norm: 'MCP-R10',
    needs: 'legacy',
    expects: 'a client of an earlier revision still opens with initialize, gets a version it can speak, lists and calls',
    run: (s) => each(s, async (line, road) => {
      const old = (method: string, params: Json = {}): Message => ({ jsonrpc: '2.0', id: `old-${method}`, method, params });
      const send = async (message: Message, version?: string) => {
        if (road !== 'HTTP') return line.send(message);
        const http = s.server!.http!;
        const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...http.headers, ...(version ? { 'MCP-Protocol-Version': version } : {}) };
        return (await readReply(await (http.fetch ?? fetch)(new Request(http.url, { method: 'POST', headers, body: JSON.stringify(message) })), message.id))!;
      };
      const open = (version: string) => old('initialize', { protocolVersion: version, capabilities: {}, clientInfo: { name: 'std-mcp', version: '0.1.0' } });
      let agreed = '';
      for (const [asked, known] of [['2025-06-18', true], ['1999-01-01', false]] as const) {
        const r = result(await send(open(asked)), 'initialize');
        agreed = String(r.protocolVersion);
        check(known ? agreed === asked : (LEGACY_VERSIONS as readonly string[]).includes(agreed), `initialize with ${asked} was answered with ${agreed}`);
        check((r.capabilities as Json | undefined)?.tools && r.serverInfo, `initialize: no tools capability or serverInfo: ${say(r)}`);
        if (known) {
          const tools = result(await send(old('tools/list'), agreed), 'tools/list of an earlier revision').tools as Tool[];
          check(tools?.some((t) => t.name === s.server!.call.name), 'an earlier client does not see the tools');
          const problems = callProblems(result(await send(old('tools/call', { ...s.server!.call }), agreed), 'tools/call of an earlier revision'));
          check(problems.length === 0, problems.join('; '));
        }
      }
    }),
  },
  {
    id: 'client.lists-and-calls',
    norm: 'MCP-R11',
    needs: 'client',
    expects: 'a client sends version, capabilities and equal headers with every request, and reads all pages and a streamed answer',
    async run({ client }) {
      await against(modernServer({ pages: true, stream: true }), async (url, seen) => {
        const c = await client!.connect(url);
        const names = (await c.tools()).map((t) => t.name);
        check(say(names) === say(['echo', 'fail', 'zurück']), `the client saw the tools ${say(names)}, not echo, fail and zurück`);
        const text = 'größe\nänderung';
        const got = await c.call('echo', { text, region: 'Zürich' });
        check(got.content?.[0]?.text === text, `the client read ${say(got)} from the stream`);
        check((await c.call('zurück', { text: 'äöü' })).content?.[0]?.text === 'üöä', 'a tool with a name outside ASCII did not answer');
        const failed = await c.call('fail', {});
        check(failed.isError === true && failed.content.length > 0, `a failed call lost its reason: ${say(failed)}`);
        await c.close?.();
        const bad = seen.filter((s) => s.refused);
        check(bad.length === 0, `the client sent what a server refuses: ${bad.map((s) => `${s.method}: ${s.refused}`).join('; ')}`);
      });
    },
  },
  {
    id: 'client.header-params',
    norm: 'MCP-R11',
    needs: 'client',
    expects: 'an argument the tool marks is repeated in its header, coded when it is not plain, and a tool marked wrongly is left out',
    async run({ client }) {
      await against(modernServer({ badTool: true }), async (url, seen) => {
        const c = await client!.connect(url);
        const names = (await c.tools()).map((t) => t.name);
        check(names.includes('echo') && !names.includes('bad-header'), `a tool with a broken x-mcp-header must be left out and the others kept; the client gives ${say(names)}`);
        await c.call('echo', { text: 'a', region: 'Zürich' });
        await c.call('echo', { text: 'a' });
        await c.close?.();
        const calls = seen.filter((s) => s.method === 'tools/call');
        const header = calls[0]?.headers['mcp-param-region'];
        check(header && fromHeader(header) === 'Zürich', `Mcp-Param-Region is ${say(header)}`);
        check(calls[1] && calls[1].headers['mcp-param-region'] === undefined, 'a header was sent for an argument that is not there');
      });
    },
  },
  {
    id: 'client.unknown-version-refused',
    norm: 'MCP-R12',
    needs: 'client',
    expects: 'a server that speaks only versions unknown to the client gives a clear error, and no initialize is sent to it',
    async run({ client }) {
      await against(modernServer({ versions: ['2099-01-01'] }), async (url, seen) => {
        const error = await (async () => { await (await client!.connect(url)).tools(); })().then(() => undefined, (e: unknown) => e);
        check(error instanceof Error, 'the client went on with a server whose versions it does not speak');
        check(error.message.includes('2099-01-01'), `the error does not name the versions of the server: ${say(error.message)}`);
        check(!seen.some((s) => s.method === 'initialize'), 'the client fell back to initialize although the server is a modern one');
      });
    },
  },
  {
    id: 'client.unknown-result-refused',
    norm: 'MCP-R12',
    needs: 'client',
    expects: 'an answer of an unknown resultType, or one that asks for more input, is not taken for a finished call',
    async run({ client }) {
      for (const resultType of ['input_required', 'something-new']) {
        await against(modernServer({ resultType }), async (url) => {
          const c = await client!.connect(url);
          const got = await c.call('echo', { text: 'a' }).then((r) => r, (e: unknown) => e);
          check(got instanceof Error, `the client took resultType "${resultType}" for a finished call: ${say(got)}`);
          await c.close?.();
        });
      }
    },
  },
  {
    id: 'client.earlier-server',
    norm: 'MCP-R12',
    needs: 'client-legacy',
    expects: 'with a server of an earlier revision the client falls back to initialize and keeps the session it is given',
    async run({ client }) {
      for (const answer of ['400', '200', '404'] as const) {
        await against(legacyServer({ answer }), async (url, seen) => {
          const c = await client!.connect(url);
          const names = (await c.tools()).map((t) => t.name);
          check(names.includes('echo'), `an earlier server that answers ${answer} to a new request: the client sees ${say(names)}`);
          check((await c.call('echo', { text: 'ok' })).content?.[0]?.text === 'ok', 'the call did not come back');
          await c.close?.();
          const bad = seen.filter((s) => s.refused && s.method !== 'server/discover');
          check(bad.length === 0, `the client sent what the earlier server refuses: ${bad.map((s) => `${s.method}: ${s.refused}`).join('; ')}`);
        });
      }
    },
  },
];
