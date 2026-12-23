---
type: Package
format: 1
id: norms-core
version: 0.2.3
title: "Norms"
icon: icon.svg
description: "Where a project keeps its rules, principles, defaults, tenets and waivers, their contours, and checks for the form of the norms themselves; as a standard, the form of the rule pages a package lays."
requires:
  contours: "^0.2.0"
  collections: "^0.2.0"
  std-standard: "^1.0.0"
  generators: "^0.1.0"
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: norms
  page: packages/conventions/norms
  check: standard/check.ts
  level: check
hooks:
  - {name: norms-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/norms-core/NS-R08.md, timeout: 20}
actions:
  - name: levels
    run: checks/levels.ts
    check: true
    norm: /norms/rules/norms-core/NS-R01.md
    title: "Norm strength is MUST, SHOULD or MAY"
  - name: waivers
    run: checks/waivers.ts
    check: true
    norm: /norms/rules/norms-core/NS-R03.md
    title: "A waiver is written in full and has not expired"
  - name: floor
    run: checks/floor.ts
    check: true
    norm: /norms/rules/norms-core/NS-R04.md
    title: "No open waivers from floor norms"
  - name: review
    run: checks/review.ts
    check: true
    norm: /norms/rules/norms-core/NS-R05.md
    title: "The norm's review date has not passed"
  - name: enforcers
    run: checks/enforcers.ts
    check: true
    norm: /norms/rules/norms-core/NS-R07.md
    title: "A norm has an enforcer; for \"blocks\" the enforcers exist in the project"
  - name: context
    run: checks/context.ts
    title: "Active rules as a list for the agent's context"
---

# Norms

## What it is

Where a project keeps its norms and how a rule becomes active. The package brings five collections (rules,
principles, defaults, tenets, waivers) and four contours (tenets have no contour), taken unchanged from the old
`norms` layer package. It is also the standard of a package that lays norms: every package with rule pages (every
standard is one) is judged by the form of those pages, and the fix, the scaffolds and the doctor below repair and lay
them.

From the old norms package `std-norm-system` only the norms whose enforcer is a check of this package were taken:
NS-R01 (strength words), NS-R03 (a waiver as a record), NS-R04 (the floor, the part about waivers), NS-R05 (review
date). NS-R07 "every norm must have an enforcer" was added during assembly; NS-R08 (the form of a rule page), NS-R09
(a package's own folder) and the judge NS-J01 came with the standard. The `context` action is not a check: it prints
the active rules as a list, to put them into an agent's context.

Boundary: the package does not bring the layer page `norms.md` and the layer ontology, the tenet records themselves
(they are in the old package `base-tenets`) and the rule-map lens.

## Why it exists

A rule that lives in an instruction to an agent holds until the next long conversation, and a rule marked "blocks" with
nothing behind it stops nobody. An exception made once and not written down cannot be told from a violation a month
later, and a rule about a library or a law quietly goes out of date. Here a rule is a record: its strength, what
enforces it, why it exists, and a waiver with an end date. The number to watch is the rules without an enforcer.

It does not make a rule active, which is the owner's act in the contour of rules, and it does not record why a choice
was made (`decisions`). How the check of a standard is written is `std-standard`.

## File map

- `checks/*.ts`: the project checks (run in a project's root, one line per finding); `checks/pagelib.ts` is shared
  with the `decisions` and `owner` packages.
- `standard/check.ts`: the check of a follower package (NS-R01, NS-R05, NS-R07, NS-R08, NS-R09) on std-standard's kit;
  `lib/rule-page.ts`: the keys and words of a rule page and the text of a new one.
- `actions/fix-rule.ts` (fix), `actions/new.ts` and `actions/new-rule.ts` (scaffolds), `actions/doctor.ts` (doctor),
  `hooks/pre-commit.ts` (the hook), `judges/rule.md` (NS-J01).
- `pages/norms/`: the collections, contours and rule pages; `pages/packages/conventions/norms.md`: the brief.

## Start here

Read the brief `pages/packages/conventions/norms.md`, then `standard/check.ts`. A new rule in a package:
`bun ../norms-core/actions/new-rule.ts --id ABC-R02 --title "..." --apply` in its folder (or `--json '{...}'`). Where a
package stands: `bun norms-core/actions/doctor.ts <folder>`; repair: `bun ../norms-core/actions/fix-rule.ts --apply`
in the follower's folder.

## Conventions

- The strength is MUST, SHOULD or MAY, in capitals; other words carry none.
- A rule is one sentence that can be answered yes or no, with its reason in `because`.
- `mode` says what a break does: a rule that blocks names an enforcer that exists.
- A waiver has an end date, and a norm of the floor has no waiver.
- The rules of a package stand in `pages/norms/rules/<package id>/`, so two packages cannot overwrite each other.

## Checks

`bun test` here: the standard's check on this package and on followers that keep and break each norm, the fix as a
dry run, with --apply and twice, and both scaffolds twice. In a project: `shtuk check` runs the project checks.

## Examples

A rule page, shortened, from `contract-store`:

```yaml
type: Rule
ruleId: STORE-R01
title: "A missing record reads as null"
requirement: "Get of a path nobody wrote returns null."
level: MUST
enforcers: [.shtukbase/packages/contract-store/conformance/suite.ts]
enforcerKind: gate
```

`bun ../norms-core/actions/new-rule.ts --id ABC-R02 --title "A letter names its sender"` shows the page it would lay, and
`--apply` writes it.

## Related

- `contours` and `collections`: the life of a rule and the form of its records.
- `decisions`: why something was chosen; `std-standard`: how the check behind a rule is written.
- `hooks`: runs the checks at a commit.

## Sources

- [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119), read on 2026-12-22: MUST, SHOULD and MAY. RFC 8174, that only
  capitals carry the strength, is taken through the rule page NS-R01.
- The layer `norms` 0.1.6 in `apps/standard/archive/norms`: the collections and the contours, unchanged.
- The package `std-norm-system` 0.1.1 in `apps/standard/archive/std-norm-system`: NS-R01, NS-R03, NS-R04 and NS-R05,
  those of its norms that a script can hold.
- New here: NS-R07 to NS-R09, the judge NS-J01, the fix and the scaffolds. No code was copied from outside.
