---
type: Package
format: 1
id: std-wcag
version: 0.1.1
title: "WCAG 2.2 AA in a browser"
icon: icon.svg
description: "Looks at the screens of a library or an application in a headless browser and says what breaks WCAG 2.2 AA: contrast, names, markup, focus, size of what is pressed, narrow windows. One test for a follower, one command for any page."
requires: {std-standard: ^1.0.9}
follows: [std-package@^1, std-standard@^1]
standard:
  name: wcag
  page: ui/conventions/wcag
  check: standard/check.ts
  suite: conformance/suite.ts
  level: check
hooks:
  - {name: wcag-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/std-wcag/WCAG-R01.md, timeout: 30}
settings:
  - {key: CHROME, kind: text, label: "Path to Chrome or Chromium (default: the application of macOS, or one on the PATH)", env: CHROME}
---

## What it is

The outside standard for access, WCAG 2.2 at level AA, as far as a program can judge it on a drawn page. A package with
components or screens follows it with `std-wcag@^0.1` and gives the list of its screens; the rest is done here.

## Why it exists

Contrast, focus and the size of a target exist only when a page is drawn, so reading the code misses them. Our two component
libraries had tests of format, colours and overflow, and still on the first look 71 of 225 states broke WCAG: error text at
3.7:1, buttons of an open record that did not show the focus, switches without a name. Every page made of them had the same
faults. The measure is the number of states that break it: none of 868 in the HTML library now, in both themes.

## File map

- `lib/browser.ts`: serves the screens, starts the browser and brings the report; `lib/probe.ts` runs in the page: axe-core,
  the focus and the narrow window.
- `lib/norms.ts`: the norms a browser judges and which rule belongs to which; `lib/screens.ts`: the types.
- `lib/suite.ts`: `wcagSuite`, what a test calls; `lib/look.ts`, `lib/exceptions.ts`: the files of a follower.
- `conformance/suite.ts`: a case a norm; `standard/check.ts`: the quick check without a browser.
- `actions/look.ts` (looks at a page and prints), `actions/new.ts` (scaffold), `actions/doctor.ts` (doctor), `hooks/pre-commit.ts`.
- `pages/ui/conventions/wcag.md`: the brief; `pages/norms/rules/std-wcag/`: one page a norm; `judges/wcag.md`: WCAG-J01.
- `package.json`, `bun.lock`: axe-core, the only dependency.

## Start here

```
cd std-wcag && bun install
bun actions/look.ts https://example.com/
bun actions/new.ts ../my-library --apply
```

## Conventions

- axe-core is used as it is published and is not copied into this repository: its licence, MPL-2.0, asks that changes to its
  files be published, and we make none. It is loaded only while a test or `look` runs.
- A finding is an element, a measure and a rule; a place the browser cannot decide is counted and left to a person.
- An application is passed through a local server, so that its pages and the probe have one origin; the headers that forbid
  frames are taken off on the way. Nothing but the application itself is asked.
- Moving things are brought to their end before they are judged: text that is still fading in has no contrast yet.

## Checks

`bun test` here looks at a page that keeps every norm and at fifteen broken in one way each, at a page that draws itself
late, and at an application behind headers that forbid a frame; it also asks axe-core for all its rules and finds each a norm.

## Examples

```
$ bun std-wcag/actions/look.ts page.html
WCAG-R04 Text can be read on what lies behind it: no, 1
  /page.html: main > p: Element has insufficient color contrast of 1.91 (foreground color: #bbbbbb, …) (color-contrast)

1 looked at, 1 found
```

`shtukbase-ui-html/conformance/wcag.ts` gives every state and every value of a control in two themes;
`shtukbase-ui-react/conformance/wcag.ts` the same components as React draws them.

## Related

- `design-a11y`: six checks over code and two judges, for a project that has no page to run.
- `design-components`: the format of a component and its states. `design-tokens`: the names of the colours.
- `shtukbase-style`: the `-ink` step of a hue is the colour to write with; the hue itself is for fills and pictures.

## Sources

- https://www.w3.org/TR/WCAG22/: the guidelines.
- https://github.com/dequelabs/axe-core: the rules, version 4.14.1, MPL-2.0.
- `shtukbase-ui-html`: the way to run a headless browser without another library, from its test of overflowing text.
