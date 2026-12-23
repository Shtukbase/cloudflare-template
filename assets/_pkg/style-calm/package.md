---
type: Package
format: 1
id: style-calm
version: 0.1.4
icon: icon.svg
title: "The Calm style"
description: "A style package of the Shtukbase kit: CSS variables only (colours, fonts, radii, shadows, hues) for a light and a dark theme — the quiet look of the package map: white and warm grey surfaces, thin lines, colour only as an accent, grey outlined chips."
requires: {}
contributes:
  - {style: style.css}
  - {theme: style.css, mode: both}
follows: [std-package@^1]
---

# The Calm style

A **style package**: one CSS file of variables, nothing else — no classes, no selectors but `:root` (light) and
`:root[data-theme="dark"]` (dark). The classes that use these variables come from the space's components package
(`components-kit` by default).

the quiet look of the package map: white and warm grey surfaces, thin lines, colour only as an accent, grey outlined chips.

## How it is used

A space has one active style: the key `style:` in the front matter of the space's `index.md` (default
`style-desktop`). The host serves the active style's file at the stable address `/_kit/style.css`; pages never
name the style. To switch a space to this style, install the package and set `style: style-calm`.

Outside a host (a file opened from disk, a report in the repository) a page links the file relatively, see
`components-kit/README.md`.

## Variables

The names of the token contract of `design-tokens` (`--background`, `--border`, `--sb-hue-6` and the others) are set at the end of
the file over the names below, so a view or a component that reads them looks right in this style too.

The set every style defines (the contract the components use): grounds `--bg --bg2 --bg3 --panel --lx-card --tray
--wash --wash2 --card-hover --canvas --canvas-dot --canvas-grid`, the text column `--block-max`, text `--ink --lx-muted --faint`, lines `--line --line2`,
accent `--lx-accent --accent-soft --selection`, shadows `--shadow --shadow-lift --shadow-peek`, shape `--lx-radius
--radius-lg`, fonts `--font --mono`, hues `--c-<hue> --cb-<hue> --cf-<hue> --ct-<hue>` for default, gray, brown,
orange, yellow, green, blue, purple, pink, red, teal; optional chip knobs `--chip-bg --chip-ring --chip-dot-radius
--chip-dot-pad --chip-dot-gap --chip-dot-mark`.

Made from `kit-style` `skins/kit.css` + `skins/calm.css` (2026-11-29).
