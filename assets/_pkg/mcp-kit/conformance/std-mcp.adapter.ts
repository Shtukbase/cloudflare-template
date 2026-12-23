import { join } from 'node:path';
import type { McpSubject } from '../../std-mcp/src/index.ts';
import { connectHttp, createServer, serveHttp } from '../src/index.ts';
import { surface } from './example.ts';

export const runsOn = ['any'];
export const features = ['server', 'http', 'stdio', 'local', 'auth', 'legacy', 'client', 'client-legacy'];

const TOKEN = 'example-token';

export async function create() {
  const handle = serveHttp(createServer(surface), {
    at: 'local',
    auth: { check: async (token) => (token === TOKEN ? { user: 'ada' } : null), servers: ['https://id.example.com'], scopes: ['tools'] },
  });
  const host = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handle });
  return {
    subject: {
      server: {
        http: { url: `http://127.0.0.1:${host.port}/mcp`, headers: { Authorization: `Bearer ${TOKEN}` } },
        stdio: { command: [process.execPath, join(import.meta.dir, 'example.ts')] },
        call: { name: 'sum', arguments: { numbers: [2, 3] } },
        fails: { name: 'sum', arguments: { numbers: 'two' } },
      },
      client: { connect: (url: string) => connectHttp(url, { client: { name: 'mcp-kit', version: '0.1.0' }, timeoutMs: 10_000 }) },
    } satisfies McpSubject,
    dispose: () => host.stop(true),
  };
}
