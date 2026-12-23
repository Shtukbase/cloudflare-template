---
type: Package
format: 1
id: html-app-kit
version: 0.1.2
title: "HTML app kit"
icon: icon.svg
description: "Opens the HTML pages of a package in Chrome: for the suite of contract-app, alone and in front of a host that answers, refuses and changes; and for tests of its own, with the keys and the pointer of a person."
follows: [std-package@^1]
requires:
  contract-app: ^0.1.3
  contract-editor: ^0.1.0
  std-wcag: ^0.1.1
  components-kit: ^0.1.0
  style-desktop: ^0.1.0
  style-workspace: ^0.1.0
  shtukbase-ui-html: ^0.3.0
targets: {any: ready}
---

## What it is

What a package with HTML pages needs to prove them: a host with a few records, a browser that opens each page alone and in a frame, and the
scenes of `contract-app` played in front of it. The package under test writes its records and, for an App, how a person changes one.

For what the scenes do not cover there are hands: `openPage` opens one page in the frame of a layout, over a space of a few Markdown files in
memory, and the test types, drags, pastes, takes pictures and reads what was written.

## Why it exists

A page is easy to read and hard to trust: what it does when the host refuses or a stranger writes to it shows only in a browser. Each package
with a page would write this host again. The measure is that an adapter is ten lines of data.

## File map

- `src/index.ts`: `appAdapter`, `appSubject`, `canLook`, `withProbe`; serves the pages and starts the browser.
- `src/host.ts`: the host page: the frame, the answers, the scenes. `src/probe.ts`: runs inside the page and tells its text, theme and errors.
- `src/tape.ts`: what they say to each other.
- `src/hands.ts`: `openPage`, `openSpace` (the whole space in a real layout, for what happens between two pages) and what they open: `type`, `press`, `click`, `drag`, `wheel`, `paste`, `run`, `until`, `spoken`, `picture`, `pdf`.
- `src/editor.ts`, `stage/`: `editorAdapter`, one editor of `contract-editor` alone on a page, for the suite of that contract.
- `src/space.ts`: `MemorySpace`, the files of a space in memory: it answers as `shtuk serve` does, with revisions and conflicts.
- `src/chrome.ts`: one browser for all tabs of a process, closed when the last one is.
- `test/kit.test.ts`: pages that keep the contract and pages that break it, in Chrome. `test/hands.test.ts`: the hands on a small page.
  `test/editor.test.ts`: the suite of `contract-editor` on a sound editor and on twelve broken ones.

## Start here

See `lens-collection/conformance/contract-app.adapter.ts`, the shortest one. For a test with hands:

```ts
const on = await openPage(dir, { file: 'lens/page.html', path: '/plan.md', space: { '/plan.md': '# Plan\n' } });
await on.click('text=Plan'); await on.type('!');
await on.elsewhere('/plan.md', '# Plan of Ann\n');   // another person writes
expect(on.space.text('/plan.md')).toBe('…');
await on.close();
```

## Conventions

- One browser looks at all pages of a package, once, whatever the number of cases.
- Titles of records come with markup in them, so that a page which trusts them is seen.
- The folder of a collection is its path without `.md`.
- A page opened with hands stands in the frame every layout gives it (`sandbox="allow-scripts"`), so what the frame forbids fails here too.
- `Control+a`, `z`, `y`, `c`, `x` and `v` are given to the browser as acts of editing, because it does not do them for keys sent by a program.
- Without a Chrome or Chromium the feature `browser` is absent and the cases that need it are left out. `CHROME` names one.

## Checks

`bun test`; it needs a Chrome or Chromium and is left out without one.

## Examples

```ts
import { withProbe } from './src/index.ts';

console.log(withProbe('<!doctype html><head><title>x</title>', 'probe()', null).startsWith('<!doctype html><head><script>'));
// true
```

## Related

`contract-app` and `contract-editor`: the standards. `std-wcag`: looks at the same pages for people who see, hear or move differently, and starts the browser here.
`react-pane`: the same service for panes.

## Sources

- `std-wcag`: how a browser is found, started and stopped.
- `layout-basic`: the host this one stands in for.
- [Chrome DevTools Protocol](https://github.com/ChromeDevTools/devtools-protocol): the domains Input, Page, Runtime and Accessibility, as the
  installed Chrome 1.3 protocol answers them (tried on 2026-12-22). No library is used: Puppeteer and Playwright bring a browser of their own.
