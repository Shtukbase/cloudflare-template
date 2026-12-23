---
type: Package
format: 1
id: design-components
version: 0.1.19
icon: icon.svg
title: "Design components"
description: "The component collection of a design: headers in component files become pages, a data file for lenses, a Custom Elements Manifest and Storybook stories; checks that the pages are fresh, uses exist, a level uses only levels below, and component CSS has tokens only."
requires:
  design-tokens: "^0.2.0"
  collections: "^0.2.0"
  std-standard: "^1.0.0"
  generators: "^0.1.0"
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: component-library
  page: design/conventions/component-library
  check: standard/check.ts
  level: check
hooks:
  - {name: component-library-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/design-components/DSC-R06.md, timeout: 20}
actions:
  - name: place
    run: actions/place.ts
    on: [install, update]
    title: "Add the Component kind to the placement map"
  - name: sync
    run: actions/sync.ts
    on: [install, update]
    title: "Resolve components into pages, catalog data, shared CSS, a manifest and stories"
  - name: fresh
    run: checks/fresh.ts
    check: true
    norm: /norms/rules/design-components/DSC-R01.md
    title: "Component pages and generated files are fresh"
  - name: uses-exist
    run: checks/uses-exist.ts
    check: true
    norm: /norms/rules/design-components/DSC-R02.md
    title: "Every used component exists"
  - name: no-level-up
    run: checks/no-level-up.ts
    check: true
    norm: /norms/rules/design-components/DSC-R03.md
    title: "A component does not use a component of a higher level"
  - name: tokens-only
    run: checks/tokens-only.ts
    check: true
    norm: /norms/rules/design-components/DSC-R04.md
    title: "Component CSS has tokens only"
  - name: health
    run: checks/health.ts
    check: true
    norm: /norms/rules/design-components/DSC-R05.md
    title: "Component library health, including override contract warnings (--lib)"
---

# Design components

## What it is

The components of a design, by level (primitive, composite, block, shell, page), as a collection of pages that is made from the code. The record of a component is the YAML header in the first comment of its file (HTML or TS/TSX; [the component header](/design/components-header.md)); the action `sync` turns every header into a page of the collection [Components](/design/components.md) and into three files that other tools read.

As a standard it judges an HTML component library package before it is installed: every component file has its
header, every use exists and points down, CSS has tokens only (DSC-R02 to DSC-R04, DSC-R06, DSC-R07, DSC-J01), with
fixes, scaffolds of a library and of a component, and a doctor.

## Why it exists

In November 2026 every library here had a showcase of its own and colours of its own, and none could take the place of
another. A description kept apart from the code goes stale and shows components that are gone, and a colour written into
a button stays behind when the style changes. Now the header in the component's own file is the only description: the
page, the catalogue, the manifest and the stories are made from it, and the names are the same in HTML and in React. The
number to watch is the findings of DSC-R01 to DSC-R07 in each library.

It draws nothing: the components are in `shtukbase-ui-html` and `shtukbase-ui-react`. The values of colours are
`design-tokens`, and whether a drawn component can be read and reached from the keyboard is `std-wcag`.

## File map

- `lib/`: the header parser, the project reader, the health, the outputs of `sync`; `lib/skeleton.ts`: a new component.
- `checks/*.ts`: the project checks; `actions/place.ts`, `actions/sync.ts`: the install actions.
- `standard/check.ts`: the check of a library package; `actions/fix-header.ts`, `actions/fix-follows.ts` (fixes),
  `actions/new.ts`, `actions/new-component.ts` (scaffolds), `actions/doctor.ts`, `hooks/pre-commit.ts`,
  `judges/component.md` (DSC-J01).

## Start here

Read the convention [A component library](pages/design/conventions/component-library.md) and
[the component header](pages/design/components-header.md), then `standard/check.ts`. A new component:
`bun ../design-components/actions/new-component.ts --id <id> --level primitive --apply` in a library's folder; where a
library stands: `bun design-components/actions/doctor.ts <folder>`.

## Conventions

- A component is described by the component header (`pages/design/components-header.md`); a library follows
  the convention `pages/design/conventions/component-library.md`.
- The components themselves live in the libraries; this package only describes and checks them.
- The norms are on `pages/norms/rules/design-components/`; a finding a script can repair names its fix. Every helper writes nothing without `--apply` and changes nothing on a second run.

## Checks

`bun test` here: the header parser, the sync, the project checks and health, and the standard's check on libraries
that keep and break each norm, the fixes (dry run, --apply, twice) and both scaffolds twice.

## What it installs

- The collection [Components](/design/components.md) with its views (by level, all components) and the page [the component header](/design/components-header.md).
- The action `place` (runs by itself after install and update): adds the kind `Component` to the placement map `/base/ontology/placement.md` of the package `layers`, so that the layers check passes.
- The action `sync` (runs by itself after install and update): reads every header under `/design/*/components/**` and the folders listed in `sources:` of the collection page, and writes
  - `/design/components/<id>.md`, one page per id, the HTML and the React implementation joined; the text under the page's header is kept;
  - `lib/design/components.data.js` (`window.SB_COMPONENTS`), which the lenses read;
  - `/design/custom-elements.json`, a Custom Elements Manifest;
  - `/design/stories/<id>.stories.js`, Storybook CSF 3 stories, one story per state.
- Norms and their checks:
  - DSC-R01 `fresh`: the pages and the generated files are what `sync` writes now.
  - DSC-R02 `uses-exist`: every id in `uses` is a component.
  - DSC-R03 `no-level-up`: a component uses only its own level or below; no circles.
  - DSC-R04 `tokens-only`: component CSS has no raw colour outside the fallback of a `var()`; a colour counted from a token (`oklch(from var(--x) …)`) is none.
  - DSC-R05 `health`, mode `warn`: the health of a library in bands (full, missing, fallbacks, extra); it informs and never fails.
- The convention [A component library](/design/conventions/component-library.md) (page type `Convention`, see [Conventions](/base/conventions.md)): what a library gives (names from shadcn, paths, the header, states), expects from a style (only contract names), may choose freely, the recipe for making an alternative, and its health.
- [Lens layout](/design/conventions/layout.md): the contract for interchangeable layouts. [The lens shell](/design/conventions/lens-shell.md) lists the component slots and lens author API.
- The header parser `lib/header.ts` (`parseHeader`, `validateControls`), which other packages import to test their own headers: `import { parseHeader } from '../../design-components/lib/header.ts'`.

## Where the boundary is

- The components themselves (markup, CSS, React code) are in the libraries (`shtukbase-ui-html`, `shtukbase-ui-react`); this package only describes and checks them.
- The catalog lens that shows the components is in `design-lenses`; it reads `lib/design/components.data.js`.
- The header of `/design/design.md` selects the style, libraries and layout. The `sync` action lists their CSS and the selected layout script in the design data.
- Virtual records ("items from code", no page files) wait for the engine; the header format does not change when they come.

## Examples

```
$ bun ../design-components/actions/new-component.ts --id button --level primitive --apply
$ bun design-components/actions/doctor.ts shtukbase-ui-html
```

## Related

- `shtukbase-ui-html` and `shtukbase-ui-react`: the libraries that follow this standard.
- `design-tokens`: the style the components read; `design-lenses`: the catalog lens.
- `std-standard`: the kit the check, the fixes, the scaffold and the doctor are built on.

## Sources

- [shadcn/ui](https://ui.shadcn.com/docs/theming), read on 2026-12-22: the names people already know. The list the
  health check compares with is `lib/shadcn-names.json`, taken from our package `shadcn`.
- [Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest), schema 2.1.0, BSD-3-Clause,
  read on 2026-12-22: the form of `custom-elements.json`. Only the form is used, no code.
- Component Story Format 3 of Storybook: the form of the stories; its page was not opened again for this section.
- `shtuks/projects/shtukbase-standard/specs/design-packaging-2026-11-29.md`: the decision to keep the record of a
  component in the header of its file. The census of kits is in
  `research/ecosystem-audit-2026-12-02/b-package-census.md` there.
