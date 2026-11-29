import { toolAction, tools } from './tools.ts';

export type ApiCall = (action: string, params: any) => Promise<unknown>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function handleMcp(body: unknown, call: ApiCall): Promise<unknown | null> {
  if (!isObject(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  }
  const { id, method, params } = body;
  if (id === undefined) return null;
  if (typeof id !== 'string' && typeof id !== 'number') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request ID' } };
  }

  const reply = { jsonrpc: '2.0', id };
  const success = (result: unknown) => ({ ...reply, result });
  const error = (code: number, message: string) => ({ ...reply, error: { code, message } });
  if (params !== undefined && !isObject(params)) return error(-32602, 'Expected an object for params');

  switch (method) {
    case 'initialize': {
      const version = params?.protocolVersion;
      return success({
        protocolVersion: version === '2025-03-26' ? version : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'shtukbase-space', version: '0.1.0' },
        instructions: 'This space holds Markdown pages and collections.\nUse tree to discover pages and records_list to inspect a collection before writing records.',
      });
    }
    case 'ping':
      return success({});
    case 'tools/list':
      return success({ tools });
    case 'tools/call': {
      const name = params?.name;
      const args = params?.arguments;
      const tool = tools.find(({ name: toolName }) => toolName === name);
      if (!tool) return error(-32602, 'Unknown or missing tool name');
      if (args !== undefined && !isObject(args)) return error(-32602, 'Expected an object for tool arguments');
      try {
        const result = await call(toolAction(tool.name), args ?? {});
        return success({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) ?? 'null' }] });
      } catch (cause) {
        const text = cause instanceof Error ? cause.message : String(cause);
        return success({ isError: true, content: [{ type: 'text', text }] });
      }
    }
    default:
      return error(-32601, 'Method not found');
  }
}
