// generators/connector-from-mcp: an MCP server's tool list to a connector package that follows contract-connector:
// package.md (header generated, body written once), icon.svg and src/connector.ts (ConnectorInfo, a route per tool,
// and how to reach the server). The list comes from one of:
//   --source <tools.json>   a saved tools/list result
//   --command "<cmd>"       a server started over stdio (stopped after listing)
//   --url <address>         a Streamable HTTP server; --token-env <VAR> names the variable that holds its bearer token
// Effects come from the annotations unless --effects '{"tool": "read" | "write/always" ...}' says.
// Dry run unless --apply; --check exits 1 when stale.
//   bun actions/connector-from-mcp.ts (--source F | --command C | --url U) --out <package folder> [--id ID]
//     [--title T] [--icon I] [--auth api-key|oauth2|basic|native-session] [--fields A,B] [--effects JSON]
//     [--include a,b] [--version 0.1.0] [--apply | --check]
import { basename, resolve } from 'node:path';
import { main, readData, type Generator } from '../src/core.ts';
import { connectorPackage } from '../src/connector.ts';
import { fromTools, listingOf, listOverHttp, listOverStdio, ROUTE_TYPE, type Listing } from '../src/mcp.ts';

const list = (v: unknown) => (v === undefined ? undefined : Array.isArray(v) ? v.map(String) : String(v).split(',').map((s) => s.trim()).filter(Boolean));
const AUTH = ['api-key', 'oauth2', 'basic', 'native-session'] as const;

export const connectorFromMcp: Generator = {
  name: 'connector-from-mcp',
  required: ['out'],
  async generate(params, cwd) {
    const given = ['source', 'command', 'url'].filter((k) => typeof params[k] === 'string' && params[k]);
    if (given.length !== 1) throw new Error('give exactly one of --source, --command, --url');
    let listing: Listing;
    let server: Record<string, unknown>;
    if (params.source) {
      listing = listingOf(readData(resolve(cwd, String(params.source))));
      server = { transport: 'unknown' };
    } else if (params.command) {
      listing = await listOverStdio(String(params.command), cwd);
      server = { transport: 'stdio', command: String(params.command) };
    } else {
      const env = params.tokenEnv ? String(params.tokenEnv) : undefined;
      listing = await listOverHttp(String(params.url), env ? process.env[env] : undefined);
      server = { transport: 'http', url: String(params.url) };
    }
    const effects = typeof params.effects === 'string' ? JSON.parse(params.effects) : params.effects;
    const auth = params.auth === undefined ? undefined : String(params.auth);
    if (auth && !(AUTH as readonly string[]).includes(auth)) throw new Error(`--auth ${auth}: one of ${AUTH.join(', ')}`);
    const dir = String(params.out).replace(/\/+$/, '');
    const { info, routes } = fromTools(listing, {
      id: String(params.id ?? basename(dir)),
      title: params.title === undefined ? undefined : String(params.title),
      icon: params.icon === undefined ? undefined : String(params.icon),
      auth: auth as (typeof AUTH)[number] | undefined,
      fields: list(params.fields), effects: effects as Record<string, string> | undefined, include: list(params.include),
      http: server.transport === 'http',
    });
    const name = listing.server?.name ? `the MCP server ${listing.server.name}` : 'an MCP server';
    const first = listing.instructions?.trim().split(/(?<=[.!?])\s/)[0].replace(/\s+/g, ' ');
    return connectorPackage({
      dir, info, version: String(params.version ?? '0.1.0'),
      description: first && first.length <= 200 ? first : `The connector to ${info.title}, generated from the tool list of ${name}.`,
      routeType: ROUTE_TYPE, routes, extra: { server },
      source: { kind: `the tool list of ${name}`, what: String(params.source ?? params.command ?? params.url) },
    });
  },
};

if (import.meta.main) main(connectorFromMcp);
