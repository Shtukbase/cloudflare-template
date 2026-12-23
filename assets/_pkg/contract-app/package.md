---
type: Package
format: 1
id: contract-app
version: 0.1.3
title: "HTML app contract"
icon: icon.svg
description: "One HTML file that says what it is and which actions it calls, and works in a frame of any host and by itself."
follows: [std-package@^1, std-standard@^1, std-contract@^1]
requires:
  std-standard: ^1.0.9
standard:
  name: html-app
  page: app/conventions/html-app
  suite: conformance/suite.ts
  level: strict
---

## What it is

The contract between an HTML page and what opens it: the header of the page, the messages between the page and its host, and what the page
does when there is no host or the host says no. The package also holds the JSON types that hosts and actions share.

## Why it exists

The desktop application, the layouts and the Hub open the same HTML files. Each page used to find out on its own how a host refuses, how the
theme comes and what a file opened from a folder shows, and a person saw an empty frame where one had not. The measure is that a page which
passes here opens in all of them without a change.

## File map

- `pages/app/conventions/html-app.md`: the brief; `pages/norms/rules/contract-app/`: one page a norm.
- `src/index.ts`: the header, the messages, the types of JSON and of portable actions; `src/header.ts`: `headerOf`, `writes`.
- `conformance/suite.ts`: eleven cases over what a browser saw; the browser is in `html-app-kit`.
- `test/suite.test.ts`: one breakage a norm.

## Start here

Read the brief, then `lenses-records/conformance/contract-app.adapter.ts`. `bun ../std-contract/lib/runner.ts . ../lenses-records` opens the three
pages of that package and judges them.

## Conventions

- A page is known by its header and never by its address.
- An action whose name nobody knows counts as a change.
- The page trusts its parent window and nobody else.

## Checks

`bun test`: a page that keeps the contract passes the eleven cases, and one breakage a norm is caught. The same on real files in Chrome is the
test of `html-app-kit`.

## Examples

```ts
import { headerOf, writes } from './src/index.ts';

const page = '<!--\n---\ntype: App\ntitle: Lead\ncalls: [records.read, records.write]\n---\n--><!doctype html>';
console.log(headerOf(page).calls?.filter(writes));
// [ "records.write" ]
```

## Related

`html-app-kit`: opens the pages and gives the subject of the suite. `lens-spec`: how the file of a lens is written. `layout-basic`: a host and the
client `lens.js`. `contract-miniapp-kind`, `contract-pane`: the other two ways to put something small into an application. `actions`: runs portable
actions with the capabilities they declare.

## Sources

- `layout-basic`: the messages, as its shell and its client speak them.
- `lens-spec`: the five types and the header.
- [HTML Standard, cross-document messaging](https://html.spec.whatwg.org/multipage/web-messaging.html): the sender of a message.
