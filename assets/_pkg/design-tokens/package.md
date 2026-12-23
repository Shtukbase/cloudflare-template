---
type: Package
format: 1
id: design-tokens
version: 0.2.7
icon: icon.svg
title: "Design tokens (W3C DTCG)"
description: "Design tokens in the W3C Design Tokens Community Group format: validation, a build into CSS variables (light and dark schemes), and the token contract v1 (shadcn theme names + Tailwind v4 namespaces) with a check that a style meets it."
requires:
  collections: "^0.2.0"
  norms-core: "^0.2.0"
  design-base: "^0.1.0"
  std-standard: "^1.0.0"
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: style
  page: design/conventions/style
  check: standard/check.ts
  level: check
hooks:
  - {name: style-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/design-tokens/DTK-R05.md, timeout: 20}
actions:
  - name: build
    run: actions/build.ts
    on: [install, update]
    title: "Build CSS variables from tokens (out on /design/tokens.md)"
  - name: valid
    run: checks/valid.ts
    check: true
    norm: /norms/rules/design-tokens/DTK-R01.md
    title: "Tokens are valid by the DTCG format"
  - name: fresh
    run: checks/fresh.ts
    check: true
    norm: /norms/rules/design-tokens/DTK-R02.md
    title: "CSS from tokens is rebuilt"
  - name: contract
    run: checks/contract.ts
    check: true
    norm: /norms/rules/design-tokens/DTK-R03.md
    title: "The chosen style meets the token contract (--css <file> judges any CSS file)"
  - name: health
    run: checks/health.ts
    check: true
    norm: /norms/rules/design-tokens/DTK-R04.md
    title: "Health of a style in bands (full, missing, fallbacks, extra); warns, never fails (--style, --all, --css)"
---

# Design tokens (W3C DTCG)

## What it is

Tokens are one source of design values for tools and code. The file is in the [W3C Design Tokens Community Group](https://www.designtokens.org/tr/2025.10/format/) format (version 2025.10); the `build` action builds CSS variables from it.
As a standard it judges a style package against the token contract v1 before it is installed: the names it sets, the
dark values, the references, the validity and freshness of its tokens (DTK-R05 to DTK-R11, DTK-J01), with fixes, a
scaffold of a new style and a doctor.

## Why it exists

Before the token contract every style of ours had its own names, `--ink` and `--bg` in one and `--c-…` in another, so a
component drawn for one style lost its colours under the next. Such a loss is silent: a variable nobody sets makes a
colour transparent, and a colour without a dark value shows only when somebody turns the dark scheme on. One list of
names lets a style be swapped whole, and because the list starts from the names of shadcn, a theme made for shadcn fits
too. The measure is the names of the contract a style leaves out, in both schemes.

It does not judge taste or contrast (`design-a11y`, and `std-wcag` on a drawn page), nor whether sizes keep a scale
(`design-scales`), and it holds no components (`design-components`).

## File map

- `standard/check.ts`: the check of a style package; `actions/fix-css.ts`, `fix-defaults.ts`, `fix-follows.ts` (fixes),
  `actions/new.ts` (scaffold), `actions/doctor.ts`, `hooks/pre-commit.ts`, `judges/style.md` (DTK-J01).

## Start here

Read the convention [A design style](pages/design/conventions/style.md), then `standard/check.ts`. A new style:
`bun design-tokens/actions/new.ts <id> --apply` in a packages folder; where a style stands:
`bun design-tokens/actions/doctor.ts <folder>`.

## Conventions

- Tokens are in the W3C Design Tokens Community Group format; the dark scheme is a separate file of overrides;
  references are only `{a.b}`.
- A style follows the convention `pages/design/conventions/style.md`; the built CSS custom properties are the only
  export.
- The norms are on `pages/norms/rules/design-tokens/`; a finding a script can repair names its fix. Every helper writes nothing without `--apply` and changes nothing on a second run.

## Checks

`bun test` here: the contract and health checks of a project, and the standard's check on style packages that keep
and break each norm, the three fixes (dry run, --apply, twice) and the scaffold twice.

## What it installs

- The page [Design tokens](/design/tokens.md): how the file is arranged, the build, settings (`source`, `dark`, `out`, `prefix`, `darkSelector`).
- The token contract v1: the page [The token contract](/design/contract.md) and its data [contract.json](/design/contract.json): the names a style must define (the shadcn theme variables, the Tailwind v4 namespaces), the colours that need a dark value, the optional `--sb-` extension with defaults.
- The convention [A design style](/design/conventions/style.md) (page type `Convention`, see [Conventions](/base/conventions.md)): what a style gives, expects and may choose freely, the recipe for making an alternative, and its health. The skeleton style for the recipe is the folder `skeleton/style/` of the package (installed with it in `.shtukbase/packages/design-tokens/skeleton/style/`).
- The page [Design](/design/design.md): the project's choice in its header, `style:` and `libraries:`. Style packages set `style` on install when it is empty.
- An example `design/tokens.json` (colors, spacing, radii, font, motion, shadow, border, text style) and `design/tokens.dark.json` (the dark scheme).
- The `build` action (runs by itself after install and update): tokens → `design/tokens.css`, references → `var(--…)`, the dark scheme → `.dark { … }`. `build --style <id>` builds a style package's tokens (`/design/<id>/tokens.json`, `tokens.dark.json` → `tokens.css`, dark on `.dark, [data-theme="dark"]`); `buildStyle(id)` in `actions/build.ts` does the same for the style packages.
- A small reader for other packages: `lib/contract.ts` (`readContract`, `styleChoice`, `styleCssPath`, `checkCss`, `fallbacks`, `defaultsCss`).
- Norms:
  - DTK-R01: tokens are valid by the format, references lead to tokens of the right type, no cycles; the `valid` check.
  - DTK-R02: the CSS is built from the current tokens; the `fresh` check.
  - DTK-R04: the health of a style in bands (full, missing, fallbacks, extra), mode `warn`: the `health` check informs and never fails.
  - DTK-R03: the built tokens of the chosen style define every name of the contract, and every colour also in the dark scheme; the `contract` check. It names the optional names a style leaves out (the defaults apply).

## Where the boundary is

- The resolver for token sets and the "modes" from DTCG drafts are not supported: the dark scheme is a separate file. References are only `{a.b}`, without `$ref`.
- Export is only to CSS variables; not to JS, Swift or Android.
- Scales and the contrast of values belong to the `design-scales` and `design-a11y` packages: they read the built CSS like any other.

## Examples

```
$ bun design-tokens/actions/new.ts style-demo --apply
$ bun design-tokens/actions/doctor.ts style-demo
```

## Related

- `design-scales` and `design-a11y`: they read the built CSS for scales and contrast.
- `design-components`: the components that read the tokens; `shtukbase-style`: a style that follows this standard.
- `std-standard`: the kit the check, the fixes, the scaffold and the doctor are built on.

## Sources

- [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/), the final report of the W3C
  community group of 28 October 2025, read on 2026-12-22: the format of `tokens.json`. The `$ref` form is not taken.
- [Theming in shadcn/ui](https://ui.shadcn.com/docs/theming), read on 2026-12-22: the names of the variables and the
  pairs with `-foreground`, unchanged.
- The namespaces of Tailwind 4 in `contract.json`: known from its use here, its page was not opened for this section.
- `shtuks/projects/shtukbase-standard/specs/design-packaging-2026-11-29.md`: the owner's decision of 2026-11-29 to stay
  as close to shadcn as possible. The reader and the build are our own code.
