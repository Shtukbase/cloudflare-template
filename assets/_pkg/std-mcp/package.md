---
type: Package
format: 1
id: std-mcp
version: 0.1.0
title: "Model Context Protocol"
icon: icon.svg
description: "Lets an agent use the tools of any server and a server serve any agent: which parts of the Model Context Protocol of 2026-07-28 we keep, and the cases that prove it for a server and for a client."
requires: {std-standard: ^1.0.0}
follows: [std-package@^1, std-standard@^1, std-contract@^1]
standard:
  name: mcp
  page: agents/conventions/mcp
  suite: conformance/suite.ts
  level: strict
  choice: mcp
---

# Model Context Protocol

## What it is

The Model Context Protocol (MCP) is how an agent finds and calls tools that somebody else runs. This package says which
part of it we keep: tools, over HTTP and over standard streams, in the revision of 2026-07-28, with clients and servers
of earlier revisions still served. It holds the types and helpers of the messages and 21 cases that try a server or a
client. `mcp-kit` is the implementation to use; anything else that speaks MCP can follow too.

## Why it exists

Our servers and clients each spoke the protocol by hand: fourteen places, four revisions, and none was compared with the
specification. When a revision changes, every one of them breaks in its own way, and a person only sees that "the agent
has no tools". On the day this package was written the public server of the Hub left out two fields that a strict client
needs, and nobody knew. The measure: the number of hand-written copies of the protocol, and cases that fail on a live
address.

## File map

- `src/index.ts`: the versions, the error codes, the types and what both sides compute: headers from a message, a
  message from an answer, what is wrong with a tool.
- `conformance/suite.ts`: the cases; `conformance/servers.ts`: the two servers a client is tried on.
- `actions/probe.ts`: the same cases against a running server.
- `judges/mcp.md`: what no script can see.
- `pages/agents/conventions/mcp.md`: the brief; `pages/norms/rules/std-mcp/`: one page per norm.

## Start here

To serve or call tools, take `mcp-kit` and read its page, not this one. To try a server that runs already:
`bun std-mcp/actions/probe.ts https://<address>/mcp`. To write another implementation, read `src/index.ts` (the type
`McpSubject`), then `conformance/suite.ts`.

## Conventions

- One revision is kept (`VERSION`); the earlier ones that still work are listed in `LEGACY_VERSIONS`, the newest first.
- An adapter lists what the follower is: `server` with `http`, `stdio`, `local`, `auth`, `legacy`; `client` with
  `client-legacy`. A case that needs something else is skipped and counted as skipped.
- When the specification gets a new revision, this package changes first, then `mcp-kit`, then everything on it.

## Checks

`bun test` here proves that the kept server passes, that each of 16 broken ones is caught by the case for it, and that
`probe` reads a running server. `bun ../std-contract/lib/runner.ts . <follower>` runs the suite on a follower;
`bun ../std-contract/standard/check.ts .` judges the contract. The official test of the protocol
(`@modelcontextprotocol/conformance`) is run by hand on `mcp-kit`; its page says how and what it said.

## Examples

A server that forgets how long its list may be kept:

```
$ bun std-mcp/actions/probe.ts https://tools.example.com/mcp --token-env TOOLS_TOKEN
ok   MCP-R02 server.unknown-version-refused
FAIL MCP-R04 server.tools-list: tools/list: ttlMs is undefined; a client cannot tell how long to keep the answer
```

One request, whole; nothing before it is needed:

```
POST /mcp
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: leads.count

{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"leads.count","arguments":{"stage":"new"},
 "_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
```

The same request with `Mcp-Name: leads.delete` is refused with HTTP 400 and the error -32020: a gate that reads only the
headers must not be told something else than the server.

## Related

- `mcp-kit`: the server and the client to use. `ops-router`, `actions-kit`, `generators` and `tool-gateway-bun` are
  built on it, and so are the servers of the Hub, of spaces and of an own server.
- `contract-tool-gateway`: who may call which tool, with approval and receipts. It decides; MCP only carries.
- `contract-tool-runner` and `contract-connector`: tools inside our own system need no MCP between them.
- Still written by hand, each with a copy of an earlier revision: `agent-runner`, `apps/chat-desk`, the HTTP face of
  `tool-gateway-bun`, `apps/shtukharness`, `apps/saf` and `engine/cli`.

## Sources

Read on 2026-12-22:

- The specification, revision 2026-07-28, https://modelcontextprotocol.io/specification/2026-07-28 (basic protocol,
  transports, versioning, authorization, tools) and its changelog. The meta keys, the error codes and the header names
  are the specification's; the words here are ours.
- `@modelcontextprotocol/conformance` 0.2.0, MIT: read to see which refusals the authors test, and run on `mcp-kit`. No
  code was taken.
- Not used: the official TypeScript SDK. It also carries resources, prompts, sampling and OAuth, needs a schema library,
  and our servers run on Bun and in a worker with a few hundred lines.

Ours: the suite, the servers a client is tried on, the probe.
