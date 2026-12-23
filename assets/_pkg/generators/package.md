---
type: Package
format: 1
id: generators
version: 0.1.3
title: "Generators"
icon: icon.svg
description: "Generators an agent or an automation calls with parameters: a JSON Schema or a fields schema to TypeScript types and to a collection page with its views; an OpenAPI description or an MCP server's tool list to a connector package. Output marked generated, a fresh check that says when it is stale, safe to run twice."
actions:
  - name: types-from-schema
    run: actions/types-from-schema.ts
    helper: generator
    title: "A JSON Schema or a collection's fields schema to TypeScript types (dry run unless --apply; --check for stale)"
  - name: collection-from-schema
    run: actions/collection-from-schema.ts
    helper: generator
    title: "A JSON Schema of a record to a collection page with its fields and views: a table and a board (dry run unless --apply)"
  - name: connector-from-openapi
    run: actions/connector-from-openapi.ts
    helper: generator
    title: "An OpenAPI 3.x description to a connector package that follows contract-connector (dry run unless --apply)"
  - name: connector-from-mcp
    run: actions/connector-from-mcp.ts
    helper: generator
    title: "An MCP server's tool list (a file, a stdio server or an HTTP address) to a contract-connector package (dry run unless --apply)"
  - name: fresh
    run: actions/fresh.ts
    check: true
    title: "Every generated file is fresh against its source and not edited by hand"
follows: [std-package@^1]
requires: {mcp-kit: ^0.1.0}
---

# Generators

## What it is

The helpers of class `generator` (`shtuks/projects/shtukbase-standard/specs/helpers/classes.md`): each derives files
from a source of truth and can be re-run at any time. Contours and automations call them as `program` actions with
no agent step; an agent or a person calls them the same way.

## File map

- `actions/types-from-schema.ts`: a JSON Schema (`.json`, `.yaml`) or a collection page (`.md`, its `properties:`)
  to TypeScript types.
- `actions/collection-from-schema.ts`: a JSON Schema of a record to a collection page: the fields schema
  (`collections/pages/base/fields.md`) and the saved views of `contract-collection-view`, a table of every field and
  a board grouped by the first select or phase field (`--board-by <field>` or `none`). `x-kind` and `x-collection`
  in the schema ask for a phase or a relation. `src/collection.ts` holds the mapping.
- `actions/connector-from-openapi.ts`: an OpenAPI 3.x description (JSON or YAML) to a connector package that
  follows `contract-connector@^0.1`: `package.md`, `icon.svg` and `src/connector.ts` with the `ConnectorInfo` and a
  route per operation. GET reads and the rest writes unless `x-effect` says; a read never asks, a write asks the
  policy, send and spend always ask, unless `x-approval` says. An RPC body (`oneOf` told apart by a constant, like
  `{do: ...}`) becomes one operation per constant. `src/openapi.ts` and `src/connector.ts` hold it.
- `actions/connector-from-mcp.ts`: an MCP server's tool list to the same kind of connector package. The list comes
  from a saved `tools/list` result (`--source`), a server started over stdio (`--command`) or a Streamable HTTP
  address (`--url`, with `--token-env <VAR>`: the token itself is never written). Effects come from the annotations
  (read-only reads; destructive writes and always asks; open-world sends; the rest writes and asks the policy)
  unless `--effects '{"tool": "read"}'` says. `src/mcp.ts` holds it.
- `actions/fresh.ts`: the check. It finds every file with a generators mark, re-runs its generator with the recorded
  parameters and reports what is stale or edited by hand.
- `src/core.ts`: what the generators share: parameters, the mark, the YAML writer, the write, dry run and check.
  `src/schema-ts.ts`: schema to types. `src/registry.ts`: the generators by name, for the fresh check.
- `proof/`: the output on real inputs of the repository, kept fresh by the check. The space API has no OpenAPI file in
  the repository, so `test/fixtures/space-api.openapi.json` describes it by hand from `apps/cloud/CONTRACT.md` (3, 5).
  The MCP proof lists the real tools of `apps/shtuk/src/core/mcp.ts` through `test/fixtures/shtuk-mcp-stdio.ts`.
- `test/`: the tests.

## Start here

`bun actions/<generator>.ts --source <path> --out <path>` prints what it would write; add `--apply` to write it, or
`--check` to exit 1 when the file on disk is stale. Run from the project root (the paths and the mark are relative to
it), then `bun actions/fresh.ts [path]...` from the same folder says whether everything generated is still fresh.

## Conventions

- **Parameters.** Flags (`--source x`, `--board-by status`, kebab-case becomes camelCase), `--json '<object>'`,
  `--params <file.json>`, or the automation input `SHTUK_INPUT` (JSON, as the `program` executor passes it); later
  wins: `SHTUK_INPUT`, `--params`, `--json`, flags. `apply: true` or `check: true` in the JSON choose the mode.
- **The mark.** A code file starts with `// generated by generators/<action> from <source>; do not edit. params:
  {...}; hash: <16 hex>`; a page ends its header with `generated: {by, from, params, hash}`. The hash covers the
  generated part, so a hand edit is seen.
- **Pages.** A generator owns the header of a page. Its body is written once with `fill:` markers for an agent, and
  is kept as it is on every later run.
- **Safe to run twice.** The output depends on the source and the parameters only (no time, no order of the disk).
  A second run writes nothing and prints only its report. A file without a mark, or one edited by hand, is never
  overwritten (`--force` overwrites a hand edit).
- **Output.** One line per file that changes (`would create`, `updated`, `stale: <path> [fix: generators/<action>]`),
  then the report as one JSON line: `{action, mode, files: [{path, state}], artifacts}`; the `program` executor
  takes it as the output. Exit 0 when fresh or written, 1 when stale or blocked, 2 on bad parameters.

## Checks

`fresh` (`check: true`). Run `bun test` in this folder for the tests.

## Examples

`bun apps/standard/packages/generators/actions/types-from-schema.ts --source
apps/standard/packages/contract-collection-view/schema/view.schema.json --out
apps/standard/packages/generators/proof/types/view.ts --apply` writes `proof/types/view.ts`, which type-checks
against the hand-written `ViewSpec` of `contract-collection-view`.

## Related

- `package-helpers`: the scaffolds and fixes of package format 1.
- `automations-runner`: the `program` executor that calls these actions.
- `contract-collection-view`, `view-table`, `view-board`: the views a generated collection page carries.
