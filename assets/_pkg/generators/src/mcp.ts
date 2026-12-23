// An MCP server's tool list as a ConnectorInfo and routes. The list comes from a file (a tools/list result), from a
// server started over stdio, or from a Streamable HTTP address. Effects come from the tool annotations: readOnlyHint
// reads; destructiveHint writes and always asks; openWorldHint (not read-only) sends; anything else writes and asks
// the policy. A map of effects in the parameters wins over the annotations.
import { connectHttp, connectStdio, type McpClient } from '../../mcp-kit/src/index.ts';
import { slug } from './core.ts';
import { APPROVALS, approvalOf, EFFECTS, type Approval, type ConnectorInfo, type Effect, type FieldSpec, type OperationSpec } from './connector.ts';

export type Tool = {
  name: string; title?: string; description?: string; inputSchema?: Record<string, unknown>; outputSchema?: Record<string, unknown>;
  annotations?: { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
};
export type Listing = { tools: Tool[]; server?: { name?: string; version?: string }; instructions?: string };

export const ROUTE_TYPE = `export type Route = { tool: string };`;

/** A listing from a file: a tools/list result, a JSON-RPC reply holding one, or a bare list of tools. */
export function listingOf(data: unknown): Listing {
  const d = data as Record<string, any>;
  const result = d?.result ?? d;
  const tools = Array.isArray(result) ? result : result?.tools;
  if (!Array.isArray(tools)) throw new Error('no tools: expected a tools/list result ({tools: [...]})');
  return { tools, server: d?.serverInfo ?? result?.serverInfo, instructions: d?.instructions ?? result?.instructions };
}

const CLIENT = { name: 'shtukbase-generators', version: '0.1.0' };

async function listFrom(client: McpClient): Promise<Listing> {
  try {
    return { tools: await client.tools() as Tool[], server: client.server, instructions: client.instructions };
  } finally {
    await client.close();
  }
}

/** Starts the command, reads its tools and stops it. */
export const listOverStdio = async (command: string, cwd: string, timeoutMs = 20_000) =>
  listFrom(await connectStdio(['sh', '-c', command], { client: CLIENT, cwd, timeoutMs }));

/** Reads the tools of the server at an address. */
export const listOverHttp = async (url: string, token?: string) =>
  listFrom(await connectHttp(url, { client: CLIENT, token }));

/** The effect and approval of one tool. */
export function effectOf(t: Tool, override?: string): { effect: Effect; approval: Approval } {
  const a = t.annotations ?? {};
  if (override) {
    const [e, ap] = override.split('/');
    if (!EFFECTS.includes(e as Effect)) throw new Error(`effect of ${t.name}: "${e}" is not one of ${EFFECTS.join(', ')}`);
    if (ap && !APPROVALS.includes(ap as Approval)) throw new Error(`approval of ${t.name}: "${ap}" is not one of ${APPROVALS.join(', ')}`);
    return { effect: e as Effect, approval: (ap as Approval) ?? approvalOf(e as Effect) };
  }
  if (a.readOnlyHint === true) return { effect: 'read', approval: 'never' };
  if (a.destructiveHint === true) return { effect: 'write', approval: 'always' };
  if (a.openWorldHint === true) return { effect: 'send', approval: 'always' };
  return { effect: 'write', approval: 'policy' };
}

const firstSentence = (s?: string) => (s ? s.trim().split(/(?<=[.!?])\s/)[0].replace(/\s+/g, ' ') : '');

export type McpOptions = { id: string; title?: string; icon?: string; auth?: ConnectorInfo['auth']; fields?: string[];
  effects?: Record<string, string>; include?: string[]; http: boolean };

export function fromTools(l: Listing, o: McpOptions): { info: ConnectorInfo; routes: Record<string, { tool: string }> } {
  for (const k of Object.keys(o.effects ?? {})) if (!l.tools.some((t) => t.name === k)) throw new Error(`--effects names ${k}, which the server does not list`);
  const tools = [...l.tools].filter((t) => !o.include || o.include.includes(t.name)).sort((a, b) => a.name.localeCompare(b.name));
  const operations: OperationSpec[] = [];
  const routes: Record<string, { tool: string }> = {};
  for (const t of tools) {
    const name = t.name.replace(/[^A-Za-z0-9_]+/g, '_');
    operations.push({
      name, title: t.annotations?.title ?? t.title ?? (firstSentence(t.description) || name),
      input: (t.inputSchema ?? { type: 'object', properties: {} }) as Record<string, unknown>,
      ...(t.outputSchema ? { output: t.outputSchema as Record<string, unknown> } : {}),
      ...effectOf(t, o.effects?.[t.name]),
    });
    routes[name] = { tool: t.name };
  }
  const auth = o.auth ?? (o.http ? 'api-key' : 'native-session');
  const fields: FieldSpec[] = (o.fields ?? (auth === 'api-key' ? ['token'] : [])).map((key) => ({ key, kind: 'secret', label: key }));
  const title = o.title ?? l.server?.name ?? o.id;
  return {
    info: { id: o.id || slug(title), title, ...(o.icon ? { icon: o.icon } : {}), auth, ...(fields.length ? { fields } : {}), operations },
    routes,
  };
}
