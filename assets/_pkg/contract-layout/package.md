---
type: Package
format: 1
id: contract-layout
version: 0.2.5
title: "Layout contract"
icon: icon.svg
description: "Shared template slots, named regions for panes, space information, and the browser lens protocol."
requires: {std-standard: ^1.0.9}
follows: [std-package@^1, std-standard@^1, std-contract@^1]
standard:
  name: layout
  page: ui/conventions/layout
  suite: conformance/suite.ts
  level: check
---

## What it is

The contract of the frame around the content: the slots of an HTML template that a host fills, the regions (`sidebar`, `left`,
`main`, `panel`, `dialog`) panes are mounted into, and the messages between a lens and the shell.

## Why it exists

A space, a site and a Fetch application each need a header, a menu and a place for content, and a person wants to change that frame
without touching a page. With one contract the same lenses run in every layout: a project moves from the basic one to the
studio one by changing a line. The measure is that a page and a lens need no change when the layout does.

## File map

- `README.md`: the slots of a template and the lens protocol.
- `pages/ui/conventions/layout.md`: the brief; `pages/norms/rules/contract-layout/`: one page a norm.
- `src/index.ts`: types and the renderer; `src/regions.ts`: the declaration and the frame; `src/kit.ts`: a page of the kit as a frame.
- `conformance/suite.ts`: the cases; `conformance/package.ts`: the subject of a layout that is a template;
  `conformance/fake/`: the smallest frame that passes; `conformance/fake-dom.ts`: the document the suites use.
- `bridge.js`: the shell's side of the messages: what keeps a frame to its lens, the question before an address outside the space is
  opened, the stream of changes (`watchChanges`), the place on a page that the next lens takes over (`keepPlace`), and the question of the
  browser while a lens has unsaved words. `apps/shtuk/test/lens-in-shell.test.ts` tries the last three
  in `layout-basic` and `layout-studio` in a browser, with the lens in `test/lens.html`. The test
  "lens-leaves" of the `shtuk` tool tries every way out of a frame in a real browser.

## Start here

Read the brief. A template gives `layoutOf(<its folder>)` in `conformance/contract-layout.adapter.ts`; a frame gives
`{declaration, frame}`. `bun ../std-contract/lib/runner.ts . ../layout-basic` runs the cases on one follower.

## Conventions

- Keep the common slots, keep lens frames sandboxed and held (`holdLens`, `fromLens`), and take the style from the addresses of the kit.
- A declaration of version 0.1 stays valid: `parseLayoutDeclaration` reads it as 0.2, `tabs` and `split` become features.
- A layout that names regions for panes gives a frame; one that has a template only is not asked about regions.

## Checks

`bun test` proves the fake frame, a page of the kit, a template alone, one breakage a norm. From the root of the
repository `bun test apps/shtuk/test/layout-contract.test.ts` renders all five layouts as a space.

## Examples

`layout-basic` and `layout-studio` draw the same lenses with different navigation; `hub-layout` is the frame of a public site;
`layout-web-app` that of a Fetch application.

## Related

`contract-pane`: what is mounted into the regions. `components-kit` and `lenses`: the page of the kit that `kitFrame` wraps.
`std-golden-stack`: the shell of an application, which is not a layout.

## Sources

- `layout-basic`: the shell of the first cloud application, from which the slots and the messages were taken.
- `lenses`: the regions and the way they fold, as the page of the kit has them.
