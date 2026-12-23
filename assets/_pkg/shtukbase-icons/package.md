---
type: Package
format: 1
id: shtukbase-icons
version: 0.2.0
title: "Shtukbase icons"
icon: icon.svg
description: "The Shtukbase icon set: 311 flat drawings (the package icons of the package map, common interface icons and the pictures of the app templates of the Standard) with one registry of what each means, style 79 (sticker, soft coloured outline) as the base IconStyle with its half-sticker variant and nine reserves, a build that renders the set into the shared set folder and as Iconify JSON, rules for agents to reuse before drawing, and a check that a drawing keeps the style."
requires:
  icons: "^0.2.0"
follows: [std-package@^1, icons@^0.2.0]
actions:
  - name: build
    run: actions/build.ts
    title: "Render the set in a style into /assets/icons/set and as Iconify JSON: shtuk run shtukbase-icons build [--style <id>] [--out <folder>] [--check]"
  - name: import
    run: actions/import.ts
    title: "Bring a drawing into the set without redrawing it (groups, tile, palette): shtuk run shtukbase-icons import <file.svg> --name <name> [--write]"
  - name: sticker
    run: actions/sticker.ts
    title: "Render a base's own flat drawings as stickers (79h by default), the only form a card picture takes: shtuk run shtukbase-icons sticker <flat-folder> --out <folder> [--style <id>] [--check]"
  - name: style
    run: checks/s01_style.ts
    check: true
    norm: /norms/rules/shtukbase-icons/SBI-R01.md
    title: "Every drawing keeps the set's style (flat form, palette, no plate, no outline of its own) and the rendered set is fresh"
---

# Shtukbase icons

The icon set of Shtukbase. It follows the convention [icon set](/icons/conventions/icon-set.md) of the `icons` package:
flat drawings, one registry, the SVG contract, no plate; the `icons` package gives the fields, the tiers, the checks, the
renderer and the icon lens.

What it puts in the project:

- `/design/shtukbase-icons/flat/<name>.svg` — **the flat drawings**: 99 drawings of the package map of the Standard
  (taken as drawn: groups dissolved, app tiles dropped, colours snapped to the palette; ten drawings the map used twice
  are one icon each) and 29 common interface icons drawn for the set (`search`, `settings`, `plus`, `x`, `check`, …).
- `/design/shtukbase-icons/registry.json` — **the registry**: a record per icon (name, file, description, use, avoid,
  aliases, group, added). Names follow Lucide where Lucide has the concept (`bot`, `briefcase`, `list-checks`,
  `square-terminal`), else a domain name (`collection`, `lens`, `contour`); Iconify prefix `sb`.
- `/design/shtukbase-icons/styles/` — **the icon styles** as `IconStyle` pages: `79` "sticker, soft coloured outline"
  (`role: base`: outline 1.75 in the dark step of the detail's hue, white rim 5, soft shadow), `79h` the half sticker for
  cards (rim 4.5, a weaker shadow), and the reserves the owner chose: `65`, `65h`, `66`, `66h`, `71`, `73`, `76`, `81`,
  `82`. The parameters are the style table of the package-map mock.
- `/design/shtukbase-icons/iconify.json` — the set in style 79 as an Iconify icon set (`sb:<name>`).
- `/design/shtukbase-icons/shtukbase-icons.md` — the set for people: sizes, styles, groups, how to use it.
- `/design/shtukbase-icons/agents.md` — **the rules for agents**: reuse before drawing, how to draw a new icon in the style.
- The action `sticker` — a base's own flat drawings (the pictures of its cards) rendered as stickers. Every card picture
  is a sticker of this set (the owner, 29.11 and 03.12.2026); the lens build of the `lenses` kit refuses a flat one.

After installing: `shtuk run shtukbase-icons build` (the set in style 79 into `/assets/icons/set/`, so a page writes
`icon: /assets/icons/set/<name>.svg`), then `shtuk run icons lens` and open `/design/icons.html`.

## What is checked

- **SBI-R01** (MUST, enforce): every drawing keeps the style — the flat form (drawing elements with their paint as
  attributes, no groups), the canvas `0 0 96 96`, colours from the palette, no plate under the thing (SBS-R06), no outline
  of its own (the style draws it), lines at least 2 wide, at most 1500 bytes flat; and every file of the set in
  `/assets/icons/set/` is its drawing rendered in the held style. The `style` check.
- From `icons`: ICN-R01 holds the rendered files (contract, budget, the palette of style 79); ICN-R04 (warn) holds the
  registry and the drawings together.

## Where the boundary is

- Here: the drawings, the registry, the styles, the build, the import and the style check.
- The fields, tiers, contract, renderer, prompt, lens and the convention: `icons`. The design style of the interface
  (tokens, fonts): `shtukbase-style`.
