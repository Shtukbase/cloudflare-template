---
type: Package
format: 1
id: contract-models
version: 0.2.3
title: Models contract
icon: icon.svg
description: "Lets a program change its language model without a change of code: one call with parts that stream, whole tool calls, honest errors and counted tokens, judged by eight cases."
standard:
  name: models
  page: ai/conventions/models
  suite: conformance/suite.ts
  level: strict
follows: [std-package@^1, std-standard@^1, std-contract@^1]
---

# Models contract

## What it is

The way a program of ours asks a language model: `list` gives the names, `complete` streams one answer. Behind it may stand a
provider, a gateway or an engine on the same computer. The package also holds the types by which a choice of a model, a dispatch
and a receipt travel between hosts.

## Why it exists

Every provider says it speaks the OpenAI format, and each cuts, counts and fails in its own way. A program written against one took
a cut answer for a finished one on the next, or showed the thinking of the model to a customer. The person is whoever builds on a
model and wants to change it when the price or the quality changes; the measure is a change of one address and one name.

## File map

- `src/index.ts`: `CompletionModels`, `Completion`, `CompletionDelta`; `ModelSelection`, `ModelDispatch`, `ModelReceipt`.
- `src/gather.ts`: puts the chunks of an engine or a library together into one answer.
- `conformance/suite.ts`: `script`, what the models behind the follower do, and eight cases.
- `conformance/provider.ts`: a provider that plays the script in the OpenAI format, for adapters.
- `pages/ai/conventions/models.md`: the brief; `pages/norms/rules/contract-models/`: one page for each norm.

## Start here

To ask a model by an address and a key, take `models-lite`. To put another one behind the contract, read the brief.

## Conventions

A request is a chat completion in the OpenAI format without `stream`. The parts are for the screen; the program uses the answer that
`complete` returns.

## Checks

`bun test contract-models` proves that a good client passes and that seven broken ones are each caught by the norm they break.
`bun std-contract/lib/runner.ts contract-models models-lite` runs the suite on our client.

## Examples

```ts
import type { CompletionModels } from 'contract-models';

export async function shorten(models: CompletionModels, text: string, show: (part: string) => void) {
  const [model] = await models.list();
  const answer = await models.complete({ model, messages: [{ role: 'user', content: `Shorten: ${text}` }] }, (part) => show(part.content ?? ''));
  return answer.content;
}
```

## Related

- `models-lite`: the client for one address. `contract-llm-gateway`: one door to many models, with keys of its own; it extends this contract.
- `contract-model-runtime`: the engine that runs the weights here; it extends this contract too.
- `contract-vault`: keeps the keys that a `ModelSelection` names.

## Sources

- https://github.com/openai/openai-openapi describes the format of the request and of the parts.
- `shtuks/projects/shtukbase-standard/specs/contract-graph/ai-models.md`: why the engine and the gateway extend this contract.
- Ours: the types of 0.2. New: the suite, the stand-in and the norms. The interface of weight files gave way to `contract-model-runtime`;
  nothing used it. No code was taken from outside.
