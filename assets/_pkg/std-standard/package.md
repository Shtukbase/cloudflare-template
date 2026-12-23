---
type: Package
format: 1
id: std-standard
version: 1.0.21
title: "Standard standard"
icon: icon.svg
description: "How a standard is made, and the kit every standard carries: the check protocol, findings that name their fixes, fix actions, a scaffold, a doctor, judge rules and the hook that wires the check."
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: standard
  page: packages/conventions/standard
  fields: standard/fields.schema.json
  check: standard/check.ts
  level: check
hooks:
  - {name: standard-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/std-standard/STD-R01.md, timeout: 20}
---

# Standard standard

## What it is

The kind standard for standards. A package that lists `std-standard@^1` in `follows` has the role `standard`, and
this package judges it by the kit every standard carries. It also ships that kit: `lib/kit.ts`, which every
standard's check, fixes, scaffold, doctor and hook import, and `lib/scaffold.ts`, the files a new standard starts
with. It follows itself, so it is its own first follower.

## Why it exists

Until format 1 a package said what it kept by naming a page, and nothing looked whether it did: on 2026-12-02 fifteen
packages pointed at conventions, and the tool only printed a note when the page was missing. Of the six conventions four
had all their sections, one had two and one had none, so an agent asked to make "one more like this" read the first
follower to the end and copied its accidents. A standard now brings its own check, the fixes its findings name, a
scaffold and a doctor, and the kit gives most of that code. The measure is a new follower laid by the scaffold and
finished with `full` from the doctor.

It judges how a standard is made and not whether its rules are wise: STD-J01 and the owner do that. When followers must
behave alike and not only look alike, add `std-contract`.

## File map

- `lib/kit.ts`: the check protocol (`checkMain`, `judge`, `runCheckFile`), findings that name fixes, the fix and
  scaffold protocols (`applyEdits`, `lay`), `doctorMain`, `hookMain`, `rulePage`, a small JSON Schema reader.
- `lib/scaffold.ts`: the texts of the kit (`kitFiles`, `followerFiles`, `briefPage`, ...).
- `lib/like.ts`: a new package as a working copy of a built one: `renamed` changes the names in the code and leaves the facts of
  the other one in sight. The scaffolds of `contract-connector-driver` and `std-implementation` are built on it.
- `standard/check.ts`: the check of a standard, norms STD-R01 to STD-R12.
- `actions/new-standard.ts` (scaffold), `actions/fix-brief.ts` and `actions/fix-kit.ts` (fixes),
  `actions/doctor.ts` (doctor); `hooks/pre-commit.ts`; `judges/standard.md` (STD-J01).
- `pages/packages/conventions/standard.md`: the brief; `pages/norms/rules/std-standard/`: the rule pages.

## Start here

Read the brief, then `standard/check.ts`. To make a standard: `bun std-standard/actions/new-standard.ts std-<kind>
--apply` in a packages folder, or `shtuk new standard std-<kind>`. To see where one stands:
`bun std-standard/actions/doctor.ts <folder>`.

## Conventions

- A finding names the file, the norm and the band, and the fix when a script can repair it: `[fix: <package>/<action>]`.
- A fix is a dry run until `--apply`, and a second run changes nothing.
- A new rule is laid as a candidate; only the owner makes it active.
- What a script cannot see is a judge rule with a page under `judges/`, not a guess in the check.

## Checks

`bun test` here: the check on this package itself (full), on a freshly laid standard (full) and on copies that break
each norm; the fixes as dry runs and with --apply; the scaffold twice. `bun standard/check.ts <folder>` judges one
standard by hand.

## Examples

```
$ bun std-standard/actions/doctor.ts std-wcag
std-standard/std-wcag: full
next: nothing; every follower keeps the standard
```

A package that only names a page gets `STD-R06 (fallbacks) the standard has no fields, check or suite: it is a pointer`.

## Related

- `std-package`, `std-contract`, `std-implementation`: the root standards built on the kit.
- `package-helpers`: `shtuk ready <id>` says whether a package laid here may be handed over.
- `shtuks/projects/shtukbase-standard/specs/package-format-v1/checks.md`: the check protocol.

## Sources

- `shtuks/projects/shtukbase-standard/research/ecosystem-audit-2026-12-02/a-format-and-tool.md`: the state of
  conventions that day.
- `shtuks/projects/shtukbase-standard/specs/package-format-v1/checks.md`: the check protocol; `index.md` beside it: the
  block `standard:`.
- `core`, the page on conventions: the six sections of a brief.
- `norms-core`: the keys of a rule page. No outside document was used and no code was copied.
