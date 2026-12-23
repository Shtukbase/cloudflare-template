---
type: Package
format: 1
id: space-mcp
version: "0.1.0"
title: shtukbase-space
icon: icon.svg
description: This space holds Markdown pages and collections.
follows: ["contract-connector@^0.1"]
generated: {by: generators/connector-from-mcp, from: bun apps/standard/packages/generators/test/fixtures/shtuk-mcp-stdio.ts, params: {command: bun apps/standard/packages/generators/test/fixtures/shtuk-mcp-stdio.ts, effects: {space_info: read, tree: read, records_list: read, records_read: read, space_export: read, packages_list: read, gallery_list: read}, out: apps/standard/packages/generators/proof/connectors/space-mcp}, hash: "5777c44b184c784a"}
---

# shtukbase-space

## What it is

An agent connects to one Shtukbase space through its MCP server to read and write pages and collections.
This package is the proof of `generators/connector-from-mcp` on the real tool list of `apps/shtuk/src/core/mcp.ts`,
started over stdio by `test/fixtures/shtuk-mcp-stdio.ts`. The server marks no annotations, so the reads are named in
`--effects`.

The connector to shtukbase-space, generated from the tool list of the MCP server shtukbase-space (`bun apps/standard/packages/generators/test/fixtures/shtuk-mcp-stdio.ts`). It follows `contract-connector`:
it signs in with `native-session`.

## File map

- `src/connector.ts`: generated, never edited by hand. `info` is the `ConnectorInfo`, `routes` say how the keeper
  performs each operation. Regenerate with the command in its first line.

## Start here

A local space needs no key over stdio; a served space takes the token `shtuk serve` prints.

## Conventions

The header and `src/connector.ts` are generated: change the source or the parameters, then regenerate. This body is
written once and kept.

## Checks

`generators/fresh` says when `src/connector.ts` or the header is stale against the source.

## Examples

`records_list` with `{collection: "/leads.md"}` calls the tool `records_list` and answers the collection and its
records.

The operations, their effects and approvals are in `info.operations` of `src/connector.ts`.

## Related

- `contract-connector`: the contract this package follows.
