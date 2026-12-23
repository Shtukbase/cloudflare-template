---
type: Package
format: 1
id: models-lite
version: 0.1.3
title: Models Lite
icon: icon.svg
description: "Asks any language model that speaks the OpenAI format, by one address and one key, and streams the answer to a page or a program."
requires: {contract-models: ^0.2.3, std-openai-compatible: ^0.1.0}
targets: {browser: ready, desktop: ready, vps: ready, cli: ready}
settings:
  - {key: baseUrl, kind: text, label: "Provider URL", default: "https://openrouter.ai/api/v1"}
  - {key: model, kind: text, label: "Model", default: "openai/gpt-4o-mini"}
  - {key: apiKey, kind: secret, label: "Gateway key"}
  - {key: CHAT_PROXY_PORT, kind: text, label: "Port of the local relay", env: CHAT_PROXY_PORT}
  - {key: CHAT_DEV_ORIGIN, kind: text, label: "One more page address that may use the local relay", env: CHAT_DEV_ORIGIN}
follows: [std-package@^1, contract-models@^0.2.3, std-openai-compatible@^0.1, std-implementation@^1]
---

# Models Lite

## What it is

A model for a page that loads plain scripts: one file, `llm.js`, asks any address that speaks the OpenAI format, gives the
words as they come, calls of tools and the reason to end. It implements the remote side of `contract-models` and is a client of
`std-openai-compatible`. A small relay beside it keeps the provider's key out of the page.

## Why it exists

The chat and other pages opened from a folder cannot load a module or build a bundle, and a key written in a page is
everybody's key. The measure: pages that carry a client of their own.

## File map

- `llm.js`: the client, `shtukLLM.createModels(address, key)` with `list` and `complete`, and `shtukLLM.chat` for older pages
- `relay.ts`: the relay on this computer; it adds the key and lets in only the origins it knows
- `macos.m`: the same relay inside a desktop page on a Mac
- `conformance/contract-models.adapter.ts`: the client under the eight cases of the contract
- `conformance/std-openai-compatible.adapter.ts`: how the cases of the format reach the client
- `README.md`: the settings of the relay

## Start here

Load `llm.js` with a script tag, then ask as in the example. A program that can load a module takes `completions-kit`.

## Conventions

- `finish_reason` is `length` when the answer is cut: say so to the person.
- A refusal is an error with `status` and `code`. The client asks once; the page decides whether to wait for a limit.
- The key goes to one address and is in no error. The relay sends a key only over HTTPS.

## Checks

`bun test` here runs the client under the ten cases of the model format that apply to it, on a real local server, and tries the
relay. `bun std-contract/lib/runner.ts contract-models models-lite` runs the cases of `contract-models`. `macos.m` is not tried here. No live provider was called.

## Examples

```js
const model = shtukLLM.createModels('http://127.0.0.1:8840/v1');
const answer = await model.complete({ model: 'fast', messages }, (delta) => { out.textContent += delta.content || ''; });
if (answer.finish_reason === 'length') out.append(' (the answer is cut)');
```

Wrong: `shtukLLM.createModels('https://provider.example/v1', 'sk-...')` in a page that others open.

## Related

- `chat`: the application that uses it; `contract-models`: what it implements
- `std-openai-compatible`: the format and its cases; `completions-kit`: the client for programs

## Sources

Ours. The format is described in `std-openai-compatible`; no code was taken from elsewhere.
