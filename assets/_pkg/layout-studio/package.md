---
type: Package
format: 1
id: layout-studio
version: 0.1.9
icon: icon.svg
title: "The studio layout"
description: "A richer app shell of a space: pages open as tabs, the main area splits in two with a draggable divider, and a resizable right panel holds lenses that packages contribute to the panel slot. Lenses are the same as in layout-basic and link its lens.js."
requires:
  contract-layout: ^0.2.5
  layout-basic: "^0.1.8"
  components-kit: ^0.1.2
contributes:
  - {layout: shell.html, mode: shell, regions: [tabs, panel, split]}
settings:
  - {key: tabs, kind: bool, label: "Вкладки", default: true}
  - {key: panel, kind: bool, label: "Правая панель", default: true}
  - {key: sidebarWidth, kind: select, label: "Ширина боковой панели", default: normal, options: [narrow, normal, wide]}
follows: [std-package@^1, contract-layout@^0.2.0, std-implementation@^1]
targets: {browser: ready}
---

# The studio layout

## What it is

A shell for a space in which a person works on several pages at once: pages open as tabs, the main area splits in two so
that two pages are read side by side, and a right panel shows lenses that packages contribute to the `panel` slot. Lenses
do not change: they link `/_pkg/layout-basic/lens.js` and work in both layouts. Which lens opens a page and which are
tabs beside it follows the rule of `layout-basic`: the page's own `type`, then `for: Page`, then `for: Record`.

## Why it exists

A person who checks an order against a contract, or writes a page from the notes of another one, loses their place every
time the shell replaces the page. Who needs it: whoever reads two records or documents together. It replaces a second
browser window arranged by hand. The measure is how often both halves stay open while the person works.

## File map

- `shell.html`, `shell.css`, `shell.js`, `sidebar.js`: the shell, served at `/`.
- `test/fake-host.ts`: a host with pages kept in memory, to try the shell; `test/props-lens.html`: a demo panel lens.
- `test/shell-base.test.ts`, `test/sidebar.test.ts`, `test/split.test.ts`: the tests.
- `README.md`: the behaviour, the address format, the caching and the additions proposed to the layout contract.

## Start here

From the root of the repository run `bun apps/standard/packages/layout-studio/test/fake-host.ts 4377`, open the address it
prints, then hold Alt and press a page in the sidebar to open it on the right.

## Conventions

The settings `tabs`, `panel` and `sidebarWidth` stand in the header of this page. The view is kept in the address, so a
reload and the back button restore it; widths are kept in `localStorage`. The divider between the halves is dragged, moved
with the arrow keys and reset with Home or a double click.

## Checks

`bun test` here, and `bun test apps/shtuk/test/layout-contract.test.ts` from the root renders all layouts of the space.

## Examples

```yaml
contributes:
  - {layout: shell.html, mode: shell, regions: [tabs, panel, split]}
```

## Related

`layout-basic` (one page at a time, the frame this one builds on), `contract-layout` (the regions and the lens messages),
`layout-minimal` (no chrome).

## Sources

The behaviour of the split follows the old application of this project, read on 2026-12-22 in its port under
`engine/gui` of this repository (no code taken). Written here; `lenses-records` and `layout-basic` are reused.

## Limits

Two halves, never three. In an area narrower than 480 px only the focused half is shown. Touch, screen readers, Firefox and
Safari were not tried.
