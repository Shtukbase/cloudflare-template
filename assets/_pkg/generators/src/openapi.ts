// An OpenAPI 3.x description as a ConnectorInfo and routes. Each operation's input is one JSON Schema object: its
// path, query and header parameters and its JSON body (flattened when the body is an object). A body that is a
// `oneOf` of objects told apart by a constant (an RPC endpoint) becomes one operation per constant.
// Pure: data in, data out; `$ref`s are inlined so every operation's schema stands alone.
import { slug } from './core.ts';
import { APPROVALS, approvalOf, EFFECTS, type Approval, type ConnectorInfo, type Effect, type FieldSpec, type JsonObject, type OperationSpec } from './connector.ts';

export type Route = {
  method: string;
  path: string;
  params: { name: string; in: 'path' | 'query' | 'header' }[];
  /** `flat`: the input keys that are not parameters form the body; `key`: the body is `input.body`; null: no body. */
  body: 'flat' | 'key' | null;
  /** Keys the keeper adds to the body as they are (the constant of an RPC operation). */
  fixed?: JsonObject;
  accept?: string;
};

export const ROUTE_TYPE = `export type Route = {
  method: string;
  path: string;
  params: { name: string; in: 'path' | 'query' | 'header' }[];
  /** flat: the input keys that are not params form the JSON body; key: the body is input.body; null: no body. */
  body: 'flat' | 'key' | null;
  /** Keys the keeper adds to the body as they are. */
  fixed?: JsonObject;
  accept?: string;
};`;

type Doc = JsonObject & { paths?: Record<string, Record<string, any>>; components?: { schemas?: Record<string, any>; securitySchemes?: Record<string, any>; parameters?: Record<string, any>; requestBodies?: Record<string, any> } };

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/** Resolves a local `$ref` (`#/a/b`), or returns the value itself. */
function at(doc: Doc, v: any): any {
  for (let i = 0; i < 16 && v && typeof v === 'object' && typeof v.$ref === 'string'; i++) {
    if (!v.$ref.startsWith('#/')) return {};
    v = v.$ref.slice(2).split('/').map((s: string) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o: any, k: string) => o?.[k], doc);
  }
  return v ?? {};
}

/** A schema with every local `$ref` inlined (a cycle becomes `{}`) and the OpenAPI-only keys dropped. */
export function inline(doc: Doc, s: any, seen: string[] = []): any {
  if (Array.isArray(s)) return s.map((x) => inline(doc, x, seen));
  if (!s || typeof s !== 'object') return s;
  if (typeof s.$ref === 'string') {
    if (seen.includes(s.$ref)) return {};
    const { $ref, ...rest } = s;
    const target = inline(doc, at(doc, { $ref }), [...seen, $ref]);
    return Object.keys(rest).length ? { ...target, ...inline(doc, rest, seen) } : target;
  }
  const out: JsonObject = {};
  for (const k of Object.keys(s)) {
    if (k === 'discriminator' || k === 'xml' || k === 'example' || k === 'externalDocs') continue;
    if (k === 'nullable') continue;
    out[k] = inline(doc, s[k], seen);
  }
  if (s.nullable === true && typeof s.type === 'string') out.type = [s.type, 'null'];
  return out;
}

const human = (s: string) => {
  const w = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_./-]+/g, ' ').trim().toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};

function effectOf(method: string, x: any, fallback?: Effect): Effect {
  if (EFFECTS.includes(x?.['x-effect'])) return x['x-effect'];
  if (fallback) return fallback;
  return method === 'get' || method === 'head' || method === 'options' ? 'read' : 'write';
}
const approvalFor = (effect: Effect, ...xs: any[]): Approval => {
  for (const x of xs) if (APPROVALS.includes(x?.['x-approval'])) return x['x-approval'];
  return approvalOf(effect);
};

/** The auth of the connector, its scopes and its fields, from the security scheme the description uses first. */
function authOf(doc: Doc): Pick<ConnectorInfo, 'auth' | 'scopes' | 'fields'> & { scheme?: JsonObject } {
  const schemes = doc.components?.securitySchemes ?? {};
  const first = (doc.security as Record<string, string[]>[] | undefined)?.flatMap((r) => Object.keys(r))[0] ?? Object.keys(schemes)[0];
  const s = first ? at(doc, schemes[first]) : undefined;
  const label = (x: string) => (s?.description ? `${x}: ${String(s.description).split(/(?<=\.)\s/)[0]}` : x);
  if (!s) return { auth: 'api-key', fields: [] };
  if (s.type === 'oauth2' || s.type === 'openIdConnect') {
    const scopes = [...new Set(Object.values(s.flows ?? {}).flatMap((f: any) => Object.keys(f?.scopes ?? {})))].sort();
    return { auth: 'oauth2', ...(scopes.length ? { scopes } : {}), scheme: { name: first, type: s.type } };
  }
  if (s.type === 'http' && String(s.scheme).toLowerCase() === 'basic') {
    return { auth: 'basic', fields: [{ key: 'username', kind: 'text', label: 'User name' }, { key: 'password', kind: 'secret', label: label('Password') }], scheme: { name: first, type: 'basic' } };
  }
  if (s.type === 'http') return { auth: 'api-key', fields: [{ key: 'token', kind: 'secret', label: label('Token') }], scheme: { name: first, type: 'bearer' } };
  if (s.type === 'apiKey') return { auth: 'api-key', fields: [{ key: 'apiKey', kind: 'secret', label: label('API key') }], scheme: { name: first, type: 'apiKey', in: s.in, param: s.name } };
  return { auth: 'api-key', fields: [] };
}

/** The base address: the first server, its `{variables}` at their defaults. */
export function baseUrl(doc: Doc): string {
  const server = (doc.servers as { url: string; variables?: Record<string, { default: string }> }[] | undefined)?.[0];
  if (!server) return '';
  return server.url.replace(/\{([^}]+)\}/g, (_, k: string) => server.variables?.[k]?.default ?? `{${k}}`);
}

export type Converted = { info: ConnectorInfo; routes: Record<string, Route>; base: string; scheme?: JsonObject; serverVariables: string[] };

export function fromOpenApi(doc: Doc, opts: { id?: string; title?: string; icon?: string; include?: string[] } = {}): Converted {
  if (typeof doc.openapi !== 'string' || !/^3\./.test(doc.openapi)) throw new Error('not an OpenAPI 3.x description (no "openapi": "3.x")');
  const title = opts.title ?? String((doc.info as JsonObject | undefined)?.title ?? 'Connector');
  const id = opts.id ?? slug(title);
  const operations: OperationSpec[] = [];
  const routes: Record<string, Route> = {};
  const taken = new Set<string>();
  const add = (name: string, op: OperationSpec, route: Route) => {
    let n = name, i = 2;
    while (taken.has(n)) n = `${name}_${i++}`;
    taken.add(n);
    operations.push({ ...op, name: n });
    routes[n] = route;
  };
  for (const [path, item0] of Object.entries(doc.paths ?? {})) {
    const item = at(doc, item0);
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      const base = op.operationId ? String(op.operationId) : `${method}_${slug(path).replace(/-/g, '_')}`;
      if (opts.include && !opts.include.includes(base)) continue;
      const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((p: any) => at(doc, p))
        .filter((p: any) => ['path', 'query', 'header'].includes(p.in) && !(p.in === 'header' && /^(authorization|accept|content-type)$/i.test(p.name)));
      const byName = new Map<string, any>();
      for (const p of params) byName.set(`${p.in}:${p.name}`, p); // an operation's parameter wins over the path's
      const ps = [...byName.values()];
      const props: JsonObject = {};
      const required: string[] = [];
      for (const p of ps) {
        props[p.name] = { ...inline(doc, p.schema ?? { type: 'string' }), ...(p.description ? { description: p.description } : {}) };
        if (p.required || p.in === 'path') required.push(p.name);
      }
      const rb = op.requestBody ? at(doc, op.requestBody) : null;
      const media = rb?.content?.['application/json'] ?? Object.entries(rb?.content ?? {}).find(([k]) => /json/.test(k))?.[1];
      const bodySchema = media?.schema ? inline(doc, media.schema) : null;
      const rawBody = media?.schema ? at(doc, media.schema) : null;
      const ok = Object.entries(op.responses ?? {}).find(([code]) => /^2/.test(code))?.[1];
      const okMedia = ok ? at(doc, ok).content?.['application/json'] : undefined;
      const output = okMedia?.schema ? inline(doc, okMedia.schema) : undefined;
      const accept = ok && !okMedia ? Object.keys(at(doc, ok).content ?? {})[0] : undefined;
      const paramRoute = ps.map((p) => ({ name: String(p.name), in: p.in as 'path' | 'query' | 'header' }));
      const title0 = String(op.summary ?? human(base));
      const fallbackEffect = effectOf(method, op);

      // an RPC endpoint: one operation per constant of the discriminating key
      const key = rpcKey(rawBody, bodySchema);
      if (key) {
        for (const branch of bodySchema.oneOf as any[]) {
          const value = String(branch.properties[key].const);
          const { [key]: _k, ...rest } = branch.properties;
          const input = objectSchema({ ...props, ...rest }, [...required, ...(branch.required ?? []).filter((r: string) => r !== key)]);
          // an RPC branch is a write unless it says `x-effect`: the safe side asks the policy
          const effect = effectOf(method, branch, effectOf(method, op));
          add(value.replace(/[^A-Za-z0-9]+/g, '_'), {
            name: '', title: String(branch.title ?? human(value)), input: strip(input), ...(output ? { output } : {}),
            effect, approval: approvalFor(effect, branch, op),
          }, { method: method.toUpperCase(), path, params: paramRoute, body: 'flat', fixed: { [key]: value }, ...(accept ? { accept } : {}) });
        }
        continue;
      }
      let body: Route['body'] = null;
      if (bodySchema) {
        const flat = bodySchema.type === 'object' && bodySchema.properties && !Object.keys(bodySchema.properties).some((k) => k in props);
        if (flat) {
          Object.assign(props, bodySchema.properties);
          required.push(...(bodySchema.required ?? []));
          body = 'flat';
        } else {
          props.body = bodySchema;
          if (rb.required) required.push('body');
          body = 'key';
        }
      }
      add(base, {
        name: '', title: title0, input: objectSchema(props, required), ...(output ? { output } : {}),
        effect: fallbackEffect, approval: approvalFor(fallbackEffect, op),
      }, { method: method.toUpperCase(), path, params: paramRoute, body, ...(accept ? { accept } : {}) });
    }
  }
  const { scheme, ...auth } = authOf(doc);
  const serverVariables = Object.keys(((doc.servers as any[])?.[0]?.variables ?? {}));
  const fields: FieldSpec[] = [...(auth.fields ?? []), ...serverVariables.map((k) => ({ key: k, kind: 'text' as const, label: human(k) }))];
  const info: ConnectorInfo = {
    id, title, ...(opts.icon ? { icon: opts.icon } : {}), auth: auth.auth, ...(auth.scopes ? { scopes: auth.scopes } : {}),
    ...(fields.length ? { fields } : {}), operations,
  };
  return { info, routes, base: baseUrl(doc), scheme, serverVariables };
}

/** The key that tells the branches of a `oneOf` body apart: the discriminator, or a key every branch holds as a const. */
function rpcKey(raw: any, s: any): string | null {
  if (!s || !Array.isArray(s.oneOf) || !s.oneOf.length) return null;
  const branches = s.oneOf as any[];
  const candidates = raw?.discriminator?.propertyName ? [raw.discriminator.propertyName] : Object.keys(branches[0]?.properties ?? {});
  for (const k of candidates) {
    if (branches.every((b) => b?.type === 'object' && b.properties?.[k] && typeof b.properties[k].const === 'string')) return k;
  }
  return null;
}

const objectSchema = (properties: JsonObject, required: string[]): JsonObject => ({
  type: 'object', properties, ...(required.length ? { required: [...new Set(required)] } : {}),
});

/** Drops the OpenAPI extension keys from an input schema. */
function strip(s: any): any {
  if (Array.isArray(s)) return s.map(strip);
  if (!s || typeof s !== 'object') return s;
  return Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith('x-')).map(([k, v]) => [k, strip(v)]));
}
