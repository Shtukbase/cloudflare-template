---
type: Package
format: 1
id: style-workspace
version: 0.1.2
title: "The Workspace style"
icon: icon.svg
description: "The look of the Shtukbase desktop window (warm greys, the blue accent, Notion-like option hues) as a style of the token contract: light and dark, every required name, the twelve hues with exact chip grounds and inks."
requires: {design-tokens: ^0.2.0}
follows: [std-package@^1, design-tokens@^0.2.0]
contributes:
  - {style: style.css}
  - {theme: style.css, mode: both}
---

## What it is

The Notion-like look of the workspace as a style that components wear and that another style replaces. Every value is
the desktop window's (`engine/gui/kit-base/src/theme.rs:130-226`, the option palette of
`engine/gui/kit-base/src/tokens.rs`): white paper, the warm sidebar `#f9f8f7`, text `#2c2c2b`, hairlines `#e6e5e3`,
the accent `#2783de`; in dark, `#191919` and `#d4d4d4`. It fills the 32 required names of the token contract of
`design-tokens`, so `shtukbase-ui-html` and every lens built on the contract wear it.

`style-desktop` carries the same palette but is not this: it writes the older lens-kit names (`--bg`, `--panel`,
`--cb-*`) and follows no standard; the design system retires it. This style writes the contract names and keeps the
lens-kit names only as aliases at the end of the file, for lenses that still read them.

## File map

- [Style](style.css): light on `:root`, dark on `:root[data-theme="dark"]` and `.dark`, then the lens-kit aliases.

## Start here

Install it and set `style: style-workspace` in the space's `index.md`; the host serves it at `/_kit/style.css`.

## Conventions

The [style convention](../design-tokens/pages/design/conventions/style.md) of `design-tokens`. Hue numbers: 1 gray,
2 brown, 3 orange, 4 yellow, 5 green, 6 blue, 7 purple, 8 pink, 9 red, 10 teal, 11 default, 12 the accent; `-soft` is a
chip's ground, `-ink` its text, `-tint` a board lane's ground. The collection views map the collection file's hue
words onto these numbers (`contract-collection-view/runtime/views.css`).

## Checks

From `apps/standard/packages/design-tokens`: `bun checks/contract.ts --css ../style-workspace/style.css` exits 0
(it notes the optional motion and glow names it leaves to their defaults).

## Examples

A select option `{name: growing, color: green}` draws as a chip on `rgba(0, 96, 38, .157)` with the ink `#2a533c`,
the window's `DS_OPTION_GREEN_BG` and `_FG`.

## Related

[Token contract](../design-tokens/package.md) · [Component library](../shtukbase-ui-html/package.md) ·
[Workspace layout](../layout-workspace/package.md).
