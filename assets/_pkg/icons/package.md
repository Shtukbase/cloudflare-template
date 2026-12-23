---
type: Package
format: 1
id: icons
version: 0.2.6
title: "Page icons"
icon: icon.svg
description: "Icons for pages, as in Notion and further: an emoji, an icon from a shared set or an SVG an agent draws for the page. Tiers say which pages get which, so 20 000 service pages never get bespoke art; norms with checks, a prompt for the agent, validate and sanitize for SVG. Style-agnostic: a style plugs in with an IconStyle page; an icon set follows the convention icon-set (a registry, flat drawings, no plate), and the icon lens shows every set in every style."
requires:
  collections: "^0.2.0"
  norms-core: "^0.2.0"
  std-standard: "^1.0.0"
  generators: "^0.1.0"
  lenses: "^0.3.19"
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: icon-set
  page: icons/conventions/icon-set
  check: standard/check.ts
  level: check
hooks:
  - {name: icon-set-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/icons/ICN-R05.md, timeout: 20}
actions:
  - name: valid
    run: checks/i01_valid.ts
    check: true
    norm: /norms/rules/icons/ICN-R01.md
    title: "An icon a page refers to exists and is a valid, safe SVG"
  - name: budget
    run: checks/i02_budget.ts
    check: true
    norm: /norms/rules/icons/ICN-R02.md
    title: "A page carries only what its tier allows; bespoke files stay in the budget"
  - name: required
    run: checks/i03_required.ts
    check: true
    norm: /norms/rules/icons/ICN-R03.md
    title: "Every record of a collection that requires an icon shows one (inherited counts)"
  - name: registry
    run: checks/i04_registry.ts
    check: true
    norm: /norms/rules/icons/ICN-R04.md
    title: "An icon set and its registry agree (warn: the health of the convention icon-set)"
  - name: prompt
    run: actions/prompt.ts
    title: "Print a ready prompt for an agent to give a page its icon: shtuk run icons prompt <page.md> [--art] [--kind]"
  - name: validate
    run: actions/validate.ts
    title: "Check SVG files by the contract and the installed icon style: shtuk run icons validate <file | folder>..."
  - name: sanitize
    run: actions/sanitize.ts
    title: "Drop what the contract refuses from an SVG: shtuk run icons sanitize <file.svg> [--write | -o <out>]"
  - name: lens
    run: actions/lens.ts
    title: "Write the data of the icon lens (lib/design/icons.data.js and lib/design/icon-render.js): shtuk run icons lens [--check]"
contributes:
  - {page: icons, file: pages/design/icons.html, title: "Icons"}
---

# Page icons

## What it is

A page shows a small icon next to its title: in the sidebar, in lists and links, in the card and in the page header. The package says what an icon may be, which pages get which kind of icon, where the files lie, and checks it. The full explanation is the page [/base/icons.md](/base/icons.md); the settings are [/design/icons.md](/design/icons.md).

**What an icon is.** The field `icon:` of a page: one emoji (`icon: "🥕"`) or a path to an SVG file (`icon: /assets/icons/carrot.svg`). The field `art:` is a large picture for cards, a path to an SVG too. Files lie in `/assets/icons/`; the shared set of uniform icons lies in `/assets/icons/set/`. Nothing is inlined in the front matter.

**Tiers.** A collection says in its page how its records get icons: `icons: {tier: kind, item: "🏃"}`. `none` — no icon; `kind` — all records show the collection's one icon; `pick` — a record picks an emoji or a set icon; `bespoke` — a picture is drawn for the record, at most `max` files per collection. A collection without `icons:` gets `defaultTier` (`pick`): a drawing for a page is always a decision someone wrote down.

**For agents.** Before giving a page an icon run `shtuk run icons prompt <page.md>`: it says the page's tier and prints what to do — nothing, one emoji, or a drawing prompt with the contract and the style. After drawing: `shtuk run icons validate <file>`; a file from elsewhere: `shtuk run icons sanitize <file> --write`.

As a standard it judges an icon set package before it is installed: the set and its registry agree and every drawing
keeps the SVG contract (ICN-R05 to ICN-R07, ICN-J01), with fixes, scaffolds of a set and of an icon, and a doctor.

## Why it exists

Agents can draw a picture for any page, and left alone they do: the owner asked for this package on 2026-11-28 with
twenty thousand service pages in view, where a drawing for each is cost, review and noise. The tiers turn a drawing into
a decision someone wrote down, with a budget. The registry answers the second trouble: without one place to look, the
same thing gets a new icon each time and one icon is stretched over ten meanings. The numbers to watch are the drawn
files against the budget of each collection, and the drawings without a record.

It draws nothing itself. The set is `shtukbase-icons`, how an icon stands in a list is `lenses`, and the detailed
stickers of packages come from `studio-icons`. Large pictures for screens are `illustrations`.

## File map

- `lib/`: the icon library, the registry, the SVG contract, the lens data; `checks/*.ts`: the project checks;
  `actions/prompt.ts`, `validate.ts`, `sanitize.ts`, `lens.ts`: the tools.
- `standard/check.ts`: the check of an icon set package; `actions/fix-registry.ts`, `actions/fix-svg.ts`,
  `actions/fix-follows.ts` (fixes), `actions/new.ts`, `actions/new-icon.ts` (scaffolds), `actions/doctor.ts`,
  `hooks/pre-commit.ts`, `judges/icon-set.md` (ICN-J01).

## Start here

Read [the convention icon set](pages/icons/conventions/icon-set.md), then `standard/check.ts`. A new icon:
`bun ../icons/actions/new-icon.ts --name <name> --apply` in a set's folder; where a set stands:
`bun icons/actions/doctor.ts <folder>`.

## Conventions

- A page carries an emoji, an icon from a shared set, or an SVG drawn for it, as its tier allows.
- An icon set follows the convention `pages/icons/conventions/icon-set.md`; every SVG keeps the contract that
  `validate` checks and `sanitize` enforces.
- The norms are on `pages/norms/rules/icons/`; a finding a script can repair names its fix. Every helper writes nothing without `--apply` and changes nothing on a second run.

## Checks

`bun test` here: the project checks and tools, and the standard's check on icon sets that keep and break each norm,
the fixes (dry run, --apply, twice) and both scaffolds twice.

## What is checked

- **ICN-R01** (MUST, enforce): `icon` and `art` of every page, `icons.item` of every collection and every `.svg` in the icons folder: the file exists, lies in `/assets/icons/`, is an SVG by the contract — square `viewBox`, `xmlns`, at most `maxBytes` (4096), only drawing elements, no script, event attributes, links out of the file, text, `<style>`, `<image>` or `currentColor`; with an icon style installed, colours from its palette. The `valid` check.
- **ICN-R02** (MUST, enforce): a page carries only what its tier allows, and the bespoke files of a collection are at most its `max`. The `budget` check.
- **ICN-R03** (SHOULD, enforce): in a collection with `icons: {required: true}` every record shows an icon: its own, or the inherited one. The `required` check.
- **ICN-R04** (SHOULD, warn): an icon set and its registry agree — every drawing has a record and every record its file, a name or an alias belongs to one icon, every record says what it draws and where it fits; near duplicates are reported. The `registry` check; it reports and never fails (the health of the convention).

## Style

The package draws nothing itself and has no palette. A style package plugs in with a page `type: IconStyle` under `/design/` (or the one named by `style:` in the settings): `palette`, `viewBox`, `gradients`, `rules` (lines for the drawing prompt), `examples`. The prompt quotes it; the checks hold the palette. Without a style the contract alone holds.

An `IconStyle` page may also say `role` (`base`, the default; `variant` or `reserve`, which are shown but never held by default), `styleId`, `set` (the registry it draws) and `render`, the parameters of the renderer `lib/render.js`: `outline` (`ink`, `deep`, `hueink` or a colour), `outlineWidth`, `rim`, `rimColor`, `shadow`, `offset`, `shadowOnly`, `scale`. A palette entry that is a list is a hue: main, dark, light, deep, deeper. The renderer is pure JavaScript with no DOM: the same file renders a set in a build and in the lens.

## Icon sets: the convention

An icon set (for example `shtukbase-icons`) keeps the convention [icon set](/icons/conventions/icon-set.md): flat drawings in `/design/<set>/flat/`, one registry `/design/<set>/registry.json` (a record per icon: name, file, description, use, avoid, aliases, group, added), names by Lucide where Lucide has the concept, no plate under an icon. The prompt searches the registries first and prints the reuse rules; the agent draws only when no record means the same thing.

## The icon lens

`/design/icons.html` shows every set by colour group, each icon at the chosen size on a light and a dark surface, in the held style or in every installed style side by side; search by name, alias and meaning; a click shows the record and copies the name. The settings are in the explore panel (`explore-kit`; without it, plain fields). Build its data with `shtuk run icons lens`.

## Where the boundary is

- Here: the fields, tiers, storage, the SVG contract, the checks, the prompt, validate and sanitize, the renderer, the convention for icon sets and the icon lens.
- A set and its style: a set package such as `shtukbase-icons`.
- How icons are shown in lenses is in the lens kit (`lenses`): emoji as text, SVG through `<img>`, the fallback is the record's icon → the collection's `icons.item` → the collection page's icon → 📄.
- The look of icons is the style package's.

## Examples

```
$ bun ../icons/actions/new-icon.ts --name rocket --apply
$ shtuk run icons validate icons/rocket.svg
$ bun icons/actions/doctor.ts shtukbase-icons
```

## Related

- `shtukbase-icons`: a set that follows this standard; `lenses`: how icons are shown in lenses.
- `collections`: the records and collections that carry icons.
- `std-standard`: the kit the check, the fixes, the scaffold and the doctor are built on.

## Sources

- `shtuks/projects/shtukbase-standard/specs/page-icons-2026-11-28.md`: the owner's idea, the tiers, the storage and what
  was weighed against files (SVG inside the page's header, a cache).
- [Lucide](https://lucide.dev/license), ISC, partly MIT, licence page read on 2026-12-22: only its names are followed,
  so that a set can be swapped by name. No drawing is taken.
- The one field with an emoji or a picture is the habit of Notion, named in that page.
- The SVG contract, the renderer and the checks are our own code.
