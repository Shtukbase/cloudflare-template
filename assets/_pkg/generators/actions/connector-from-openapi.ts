// generators/connector-from-openapi: an OpenAPI 3.x description (.json, .yaml) to a connector package that follows
// contract-connector: package.md (header generated, body written once) and src/connector.ts (ConnectorInfo and the
// route of each operation). Effects come from the method (GET reads, the rest writes) unless `x-effect` says;
// approvals from the effect unless `x-approval` says. Dry run unless --apply; --check exits 1 when stale.
//   bun actions/connector-from-openapi.ts --source <openapi> --out <package folder> [--id ID, default: the folder name] [--title T] [--icon I]
//     [--version 0.1.0] [--include opA,opB] [--apply | --check]
import { basename, resolve } from 'node:path';
import { main, readData, type Generator } from '../src/core.ts';
import { connectorPackage, sentence } from '../src/connector.ts';
import { fromOpenApi, ROUTE_TYPE } from '../src/openapi.ts';

const list = (v: unknown) => (v === undefined ? undefined : Array.isArray(v) ? v.map(String) : String(v).split(',').map((s) => s.trim()).filter(Boolean));

export const connectorFromOpenapi: Generator = {
  name: 'connector-from-openapi',
  required: ['source', 'out'],
  generate(params, cwd) {
    const doc = readData(resolve(cwd, String(params.source))) as Record<string, unknown>;
    const c = fromOpenApi(doc, {
      id: String(params.id ?? basename(String(params.out).replace(/\/+$/, ''))),
      title: params.title === undefined ? undefined : String(params.title),
      icon: params.icon === undefined ? undefined : String(params.icon),
      include: list(params.include),
    });
    return connectorPackage({
      dir: String(params.out).replace(/\/+$/, ''),
      info: c.info,
      description: sentence((doc.info as Record<string, unknown> | undefined)?.description, `The connector to ${c.info.title}, generated from its OpenAPI description.`),
      version: String(params.version ?? '0.1.0'),
      routeType: ROUTE_TYPE,
      routes: c.routes,
      extra: { baseUrl: c.base, ...(c.serverVariables.length ? { serverVariables: c.serverVariables } : {}), ...(c.scheme ? { securityScheme: c.scheme } : {}) },
      source: { kind: 'its OpenAPI description', what: String(params.source) },
    });
  },
};

if (import.meta.main) main(connectorFromOpenapi);
