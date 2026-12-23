---
type: Package
format: 1
id: mcp-kit
version: 0.1.2
title: "MCP server and client"
icon: icon.svg
description: "Give agents your tools, or use the tools of any MCP server, in a page of code: revision 2026-07-28 with earlier clients and servers still served, over HTTP and standard streams, without a dependency."
targets: {any: ready}
follows: [std-package@^1, std-implementation@^1, std-mcp@^0.1]
requires: {std-mcp: ^0.1.0}
---

## What it is

Both sides of the Model Context Protocol for tools. The server takes a list of tools and one function that runs them,
and answers over HTTP, over standard streams, or inside a server that has its own sign-in. The client connects to an
address or starts a command, finds out which revision the other side speaks, lists the tools and calls them. It keeps
`std-mcp`, so a person who builds on it does not read the specification.

## Why it exists

A person who wants to give an agent three functions of their program needs an afternoon with the specification, and then
again at each new revision. Before this package we had written that fourteen times. The measure: lines between "I have a
function" and "the agent calls it" (six in the example), and the number of our servers that change when a revision does
(this package alone).

## File map

- `src/server.ts`: `createServer`, from a message to its answer; `McpError` for a request that is wrong as such.
- `src/http.ts`: `serveHttp`, a whole endpoint with its sign-in; `respond`, for a server with routes of its own.
- `src/stdio.ts`: `serveStdio`. `src/client.ts`: `connectHttp`, `connectStdio`, `McpRefused`, `McpSignIn`.
- `conformance/example.ts`: a server with one tool; `conformance/std-mcp.adapter.ts`: how the suite reaches it.

## Start here

Read the examples below, then the comments on `Surface` in `src/server.ts` and on `HttpOptions` in `src/http.ts`.
`bun mcp-kit/conformance/example.ts` starts the example over standard streams.

## Conventions

- A thrown `Error` becomes a failed result with its message, which the model reads: write what to do next, and no secret.
  A thrown `McpError` refuses the request.
- `tools` may depend on who signed in. What is not in the list for a person cannot be called by them either.
- `cacheScope` is `private` until you say otherwise. Say `public` only when everybody sees the same list.
- `signal` aborts when the client gives up. Pass it to `fetch` and to the database.
- A started command that has ended, also by a signal, fails the next request at once. Connect again for a new one.
- With `at: 'local'` the endpoint answers only by a loopback name. Listen on `127.0.0.1` as well.
- The kit does not check arguments against `inputSchema`: check them in the function, as for any other caller.
- `src/server.ts`, `src/http.ts` and the client over HTTP run in a worker; standard streams need Bun.

## Checks

`bun test` here covers what the suite does not: calls side by side, cancelling, a message in two chunks, names and
origins, sizes, sign-in per person, a command that stops. `bun ../std-contract/lib/runner.ts ../std-mcp .` runs the
suite: 21 of 21 cases.

By hand, after a change of the protocol: serve the example and run the authors' own test, such as
`npx @modelcontextprotocol/conformance@0.2.0 server --url http://127.0.0.1:4100/mcp --scenario server-stateless`. On
2026-12-22 every scenario of the server that is about tools, headers, statuses, DNS rebinding and `initialize` passed,
and every scenario of the client except OAuth, which the kit does not do. What fails there needs prompts, resources,
sampling, streaming progress or logging, which `std-mcp` does not keep.

## Examples

Give an agent a function of your program:

```ts
import { createServer, serveHttp } from '../../mcp-kit/src/index.ts';

const server = createServer({
  name: 'leads', version: '1.0.0', instructions: 'Leads of the sales team. Count before you list.',
  tools: [{ name: 'count', description: 'Counts leads of one stage: new, won or lost.', annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: { stage: { type: 'string', enum: ['new', 'won', 'lost'] } }, required: ['stage'] } }],
  call: async (_name, { stage }) => ({ content: [{ type: 'text', text: String(await countLeads(stage)) }] }),
});
Bun.serve({ port: 4100, hostname: '127.0.0.1', fetch: serveHttp(server, { at: 'local' }) });
```

Use somebody else's tools:

```ts
const tools = await connectHttp('https://tools.example.com/mcp', { client: { name: 'my-agent', version: '1.0.0' }, token });
await tools.tools();                          // [{ name: 'search', ... }]
await tools.call('search', { query: 'oak' }); // { content: [{ type: 'text', text: '3 found' }] }
```

A server that asks to sign in throws `McpSignIn`, whose `metadata` is the address that says where.

## Related

- `std-mcp`: the standard, and `probe`, which tries a running address.
- `ops-router`: two tools, search and execute, over a large catalogue of operations; it stands on this package.
- `contract-tool-gateway`: rights, approval and receipts behind the tools. `actions-kit` joins the two.
- `generators`: a connector package from the tool list of a server.

## Sources

Read on 2026-12-22: the specification of 2026-07-28 (https://modelcontextprotocol.io/specification/2026-07-28) and, for
earlier revisions, 2025-11-25. No code was taken: the official TypeScript SDK carries more than tools and brings a
schema library with it. Joined here from our own copies: the reading of requests from `ops-router`, the calls side by
side from `actions-kit`, the client from `generators`. Written anew: the headers, the refusals and the choice of
revision.
