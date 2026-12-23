// A connector package that follows contract-connector (shtuks/projects/shtukbase-standard/specs/app-composition/
// contracts.md, section 9), from a ConnectorInfo and a route per operation. Shared by connector-from-openapi and
// connector-from-mcp. Pure: data in, outputs out.
import type { Output } from './core.ts';

export type Effect = 'read' | 'write' | 'send' | 'spend';
export type Approval = 'never' | 'policy' | 'always';
export type JsonObject = Record<string, unknown>;
export type OperationSpec = { name: string; title: string; input: JsonObject; output?: JsonObject; effect: Effect; approval: Approval };
export type FieldSpec = { key: string; kind: 'text' | 'secret' | 'select'; label: string; options?: string[] };
export type ConnectorInfo = {
  id: string; title: string; icon?: string; auth: 'api-key' | 'oauth2' | 'basic' | 'native-session';
  scopes?: string[]; fields?: FieldSpec[]; operations: OperationSpec[];
};

/** The approval an effect gets unless the source says otherwise: a read never asks, a write asks the policy, sending
 * and spending always ask. */
export const approvalOf = (e: Effect): Approval => (e === 'read' ? 'never' : e === 'write' ? 'policy' : 'always');
export const EFFECTS: Effect[] = ['read', 'write', 'send', 'spend'];
export const APPROVALS: Approval[] = ['never', 'policy', 'always'];

/** The contract's types, as section 9 states them, until contract-connector ships its own src. */
const TYPES = `export type Effect = 'read' | 'write' | 'send' | 'spend';
export type JsonObject = Record<string, unknown>;
export type OperationSpec = {
  name: string; title: string; input: JsonObject; output?: JsonObject;
  effect: Effect; approval: 'never' | 'policy' | 'always';
};
export type FieldSpec = { key: string; kind: 'text' | 'secret' | 'select'; label: string; options?: string[] };
export type ConnectorInfo = {
  id: string; title: string; icon?: string; auth: 'api-key' | 'oauth2' | 'basic' | 'native-session';
  scopes?: string[]; fields?: FieldSpec[]; operations: OperationSpec[];
};`;

export type PackageSpec = {
  /** The package folder, from the working folder. */
  dir: string;
  info: ConnectorInfo;
  description: string;
  version: string;
  /** The route type and the routes: how the keeper performs each operation. */
  routeType: string;
  routes: Record<string, unknown>;
  /** Extra exports of src/connector.ts (the base address, the server command). */
  extra: Record<string, unknown>;
  source: { kind: string; what: string };
};

/** A plug, the icon every generated connector starts with. */
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#5B6B7A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/></svg>`;

const json = (v: unknown) => JSON.stringify(v, null, 2);

export function connectorPackage(p: PackageSpec): Output[] {
  const { info } = p;
  const extra = Object.entries(p.extra).map(([k, v]) => `export const ${k} = ${json(v)} as const;\n`).join('');
  const code = `// The connector ${info.id}: what it is (ConnectorInfo of contract-connector) and how the keeper performs each
// operation (routes). The keeper applies the credential and makes the call; the caller never sees it.

${TYPES}

${p.routeType}

${extra}
export const info: ConnectorInfo = ${json(info)};

export const routes: Record<string, Route> = ${json(p.routes)};
`;
  const body = `
# ${info.title}

## What it is

fill: who connects ${info.title} and what for, in two or three sentences.

The connector to ${info.title}, generated from ${p.source.kind} (\`${p.source.what}\`). It follows \`contract-connector\`:
it signs in with \`${info.auth}\`.

## File map

- \`src/connector.ts\`: generated, never edited by hand. \`info\` is the \`ConnectorInfo\`, \`routes\` say how the keeper
  performs each operation. Regenerate with the command in its first line.

## Start here

fill: how a person connects it (where the key or the sign-in comes from).

## Conventions

The header and \`src/connector.ts\` are generated: change the source or the parameters, then regenerate. This body is
written once and kept.

## Checks

\`generators/fresh\` says when \`src/connector.ts\` or the header is stale against the source.

## Examples

fill: one call a person or an agent makes through this connector, and what comes back.

The operations, their effects and approvals are in \`info.operations\` of \`src/connector.ts\`.

## Related

- \`contract-connector\`: the contract this package follows.
`;
  const frontMatter: Record<string, unknown> = {
    type: 'Package', format: 1, id: info.id, version: p.version, title: info.title, icon: 'icon.svg',
    description: p.description, follows: ['contract-connector@^0.1'],
  };
  return [
    { path: `${p.dir}/package.md`, frontMatter, body },
    { path: `${p.dir}/src/connector.ts`, text: code },
    { path: `${p.dir}/icon.svg`, text: ICON },
  ];
}

/** A short description from a longer text: its first sentence, at most 200 characters. */
export function sentence(text: unknown, fallback: string): string {
  const s = typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : '';
  if (!s) return fallback;
  const first = s.split(/(?<=[.!?])\s/)[0];
  return first.length > 200 ? `${first.slice(0, 197)}...` : first;
}
