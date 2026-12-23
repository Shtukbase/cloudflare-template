---
type: Package
format: 1
id: std-openai-compatible
version: 0.1.2
title: "OpenAI-compatible models"
icon: icon.svg
description: "Lets any program ask any model: which part of the OpenAI chat format we keep, and the cases that prove it for a server, for a gateway and for a client."
requires: {std-standard: ^1.0.0}
follows: [std-package@^1, std-standard@^1, std-contract@^1]
standard:
  name: openai-compatible
  page: agents/conventions/openai-compatible
  suite: conformance/suite.ts
  level: strict
  choice: openai-compatible
---

# OpenAI-compatible models

## What it is

`POST /chat/completions` is the way almost every provider and every local engine is asked: a list of messages goes in, an
answer comes out, whole or word by word. "Compatible" is written on all of them and means something else on each. This
package says what it means for us, holds the types, the code that reads a stream, and 27 cases that try a server, a
gateway or a client. `completions-kit` is the implementation to use.

## Why it exists

A person changes the model behind a program and expects the program to go on working. We had written this format by hand in
more than ten places. The first run of the cases on two of them found: a gateway that turned "wait a minute" of a provider
into "I am broken" and dropped the time to wait, the same gateway paying a provider for up to five minutes after the person
had left, and a client that did not say when an answer had run out of tokens, so half of it passed for the whole. The
measure: hand-written copies of the format, and cases that fail on a server people use.

## File map

- `src/index.ts`: the types; `readEvents`, `readNamedEvents` and `Joined` (a stream and its parts), `errorOf`, `repeatable` and `askedWait` (what a
  refusal means), `answerProblems` and `streamProblems` (what is wrong, in words); `OpenAiSubject` for a follower.
- `conformance/suite.ts`: the cases; `conformance/server.ts`: the scripted model server that clients and gateways are tried
  on, with 15 stories and 23 ways to break one rule.
- `actions/probe.ts`: the server cases against any address.
- `judges/openai-compatible.md`: what no script can see.
- `pages/agents/conventions/openai-compatible.md`: the brief; `pages/norms/rules/std-openai-compatible/`: one page per norm.

## Start here

To ask a model or to serve one, take `completions-kit` and read its page, not this one. To try a server:
`bun std-openai-compatible/actions/probe.ts --url http://127.0.0.1:11434/v1`. To write another implementation, read the end
of `src/index.ts` (the type `OpenAiSubject`), then `conformance/suite.ts`.

## Conventions

- An adapter lists what the follower is: `server`, `locked`, `tools`, `long`; `gateway`; `client`, `streams`, `calls`, `lists`,
  `repeats`. A case that needs something else is skipped and counted as skipped.
- A wrong request may be 400, 404 or 422: clients repeat none of them. A limit is 429 and nothing else is.
- An error in a stream is `data: {"error": {...}}`, and the stream ends there, without a reason and without `[DONE]`.
- `Joined` takes the first choice only: we ask for one answer at a time.
- `reasoning_content` and `reasoning` are read as what the model thought. They are not part of OpenAI's format; vLLM, DeepSeek
  and OpenRouter send them.

## Checks

`bun test` here proves that a scripted server, a small gateway and a small client pass, that each of 23 broken servers, 13
broken gateways and 14 broken clients is caught by the case for it, and that `probe` reads a running server.
`bun ../std-contract/lib/runner.ts . <follower>` runs the suite on a follower;
`bun ../std-contract/standard/check.ts .` judges the contract. No live provider was called.

## Examples

A server that counts its tokens wrong:

```
$ bun std-openai-compatible/actions/probe.ts --url http://127.0.0.1:8080/v1 --key-env MODEL_KEY
ok   OAI-R01 server.models
FAIL OAI-R02 server.answer: the answer: usage does not add up: {"prompt_tokens":12,"completion_tokens":8,"total_tokens":21}
```

A stream with a call of a tool and with the tokens, as it goes over the wire (`id`, `object`, `created` and `model` of each chunk
left out):

```
data: {"choices":[{"index":0,"delta":{"role":"assistant","content":null},"finish_reason":null}],"usage":null}
data: {"choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"get_weather","arguments":""}}]},"finish_reason":null}],"usage":null}
data: {"choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"city\":\"Oslo\"}"}}]},"finish_reason":null}],"usage":null}
data: {"choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}],"usage":null}
data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":8,"total_tokens":20}}
data: [DONE]
```

A refusal nobody can use is `200 {"error": "bad"}`: a client looks for the answer in it, and a person learns nothing.

## Related

- `completions-kit`: both sides to use. `llm-gateway-bun` (the gateway of Company OS) and `models-lite` (the client of pages and
  of the chat) follow this standard too.
- `contract-llm-gateway`: our own contract for a gateway with keys and budgets, which speaks this format and Anthropic's.
  `contract-models`: a model on the device or far away, behind one interface.
- `std-anthropic-messages`: the other format many agents speak; it reads its streams with `readNamedEvents` from here.
- `apps/llm-gateway` runs the cases of both formats in its tests, on `runtime-bun`.
- Not tried yet: Turbine (`apps/turbine-core/nfork`, needs a card: run `probe` on its address), and the clients still written by
  hand in `apps/shtukharness`, `apps/saf`, `apps/shtab`, `agent-runner`, `calls-core` and `tool-gateway-bun`.

## Sources

Read on 2026-12-22:

- OpenAI's API reference, https://developers.openai.com/api/reference/resources/chat (create a completion, streaming events),
  and its guides on error codes, rate limits and the move to the Responses API. The names of fields and codes are theirs;
  the words here are ours.
- The types of the npm package `openai` 7.80.0, Apache-2.0: they settled which fields are always there. No code was taken.
- WHATWG HTML, server-sent events, for how lines and events end; RFC 9110 for `Retry-After`.

Ours: the suite, the scripted server, the probe. OAI-R07, OAI-R08, OAI-R09 and OAI-R14 are ours too: the reference describes
a server and says nothing about who stands between.
