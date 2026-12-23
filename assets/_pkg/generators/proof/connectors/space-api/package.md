---
type: Package
format: 1
id: space-api
version: "0.1.0"
title: Shtukbase space
icon: icon.svg
description: "The HTTP API of one space as apps/cloud/CONTRACT.md section 3 states it: POST /_api with {\"do\": \"<action>\", ...params}, answering {\"result\": ...} or {\"error\": \"<message>\"}."
follows: ["contract-connector@^0.1"]
generated: {by: generators/connector-from-openapi, from: apps/standard/packages/generators/test/fixtures/space-api.openapi.json, params: {out: apps/standard/packages/generators/proof/connectors/space-api, source: apps/standard/packages/generators/test/fixtures/space-api.openapi.json}, hash: f0554c8d6a91ba46}
---

# Shtukbase space

## What it is

An agent or another app connects to one Shtukbase space to read and write its pages through the space API.
This package is the proof of `generators/connector-from-openapi` on the description of that API.

The connector to Shtukbase space, generated from its OpenAPI description (`apps/standard/packages/generators/test/fixtures/space-api.openapi.json`). It follows `contract-connector`:
it signs in with `api-key`.

## File map

- `src/connector.ts`: generated, never edited by hand. `info` is the `ConnectorInfo`, `routes` say how the keeper
  performs each operation. Regenerate with the command in its first line.

## Start here

The token is the one `shtuk serve` prints, or the Worker secret `SPACE_TOKEN` of a deployed space.

## Conventions

The header and `src/connector.ts` are generated: change the source or the parameters, then regenerate. This body is
written once and kept.

## Checks

`generators/fresh` says when `src/connector.ts` or the header is stale against the source.

## Examples

`records_list` with `{collection: "/leads.md"}` posts `{do: "records.list", collection: "/leads.md"}` to `/_api` and
answers the collection and its records.

The operations, their effects and approvals are in `info.operations` of `src/connector.ts`.

## Related

- `contract-connector`: the contract this package follows.
