---
type: Package
format: 1
id: contours
version: 0.2.4
title: "Contours"
icon: icon.svg
description: "What a contour is: the life cycle of one kind of record: states, the moves between them and the conditions of the moves. A collection of all contours of the project and three norms with checks: a state is from the contour, a contour is connected as a whole, a move is only an allowed one."
requires: {frame: ^0.1.0, collections: ^0.2.0, std-standard: ^1.0.0, generators: ^0.1.0}
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: contours
  page: packages/conventions/contours
  check: standard/check.ts
  level: check
hooks:
  - {name: contours-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/contours/CNT-R02.md, timeout: 20}
actions:
  - name: states
    run: checks/c01_states.ts
    check: true
    norm: /norms/rules/contours/CNT-R01.md
    title: "The state of a record is a phase of its contour"
  - name: contour
    run: checks/c02_contour.ts
    check: true
    norm: /norms/rules/contours/CNT-R02.md
    title: "A contour is connected as a whole: collection, phases, entry and exits"
  - name: moves
    run: checks/c03_moves.ts
    check: true
    norm: /norms/rules/contours/CNT-R03.md
    title: "A state changes only by an allowed move"
---

# Contours

## What it is

A contour is the life cycle of one kind of record: states (phases), the allowed moves between them and the conditions of the moves. The package puts the collection `/base/contours`, which gathers the contours of all layers, uses it to explain how a contour is written, and brings three norms; their enforcers are the package checks.

As a standard it judges a package that lays contours: the form of each contour page and, with the project rules, that
each contour is connected and each record it lays is in a phase of its contour (CNT-R01, CNT-R02, CNT-R04, CNT-J01).
`new-contour` lays a contour and its phases from flags or JSON; `fix-contour` repairs what a script can.

## Why it exists

A state in a record is only a word until something says which words exist. A misspelt state drops the record from every
board, an exit into a phase nobody wrote leaves it stuck, and a jump over a move gives a task marked ready without the
proof the move asks for. With a contour the states and moves are data, so one page serves the boards, the checks and the
agent that moves the record. The number to watch is what the three project checks find.

It does not start work when a record moves (`automations` does), does not describe the other fields of a record
(`collections` does), and is not a chain of steps with performers (`workflows` is).

## File map

- `checks/c01_states.ts`, `c02_contour.ts`, `c03_moves.ts`: the project checks; `checks/contourlib.ts`: shared.
- `standard/check.ts`: the check of a follower package; `lib/contour-page.ts`: the text of a contour and its phases.
- `actions/new-contour.ts` (scaffold), `actions/fix-contour.ts` (fix), `actions/doctor.ts`, `hooks/pre-commit.ts`,
  `judges/contour.md` (CNT-J01).
- `pages/base/contours.md`: the collection of contours; `pages/packages/conventions/contours.md`: the brief.

## Start here

Read [the collection of contours](pages/base/contours.md) and the brief, then `standard/check.ts`. A new contour:
`bun ../contours/actions/new-contour.ts --collection /<layer>/<name> --phases a,b,c --apply` in a package's folder;
where a package stands: `bun contours/actions/doctor.ts <folder>`.

## Conventions

- A contour is a page of the collection of contours (`pages/base/contours.md`); each layer package keeps its own
  contours in `<layer>/contours/`.
- A record's state is a phase of its contour; a state computed from data (overdue, done) is never a contour.
- The norms are on `pages/norms/rules/contours/`; a finding a script can repair names its fix. Every helper writes nothing without `--apply` and changes nothing on a second run.

## Checks

`bun test` here: the standard's check on followers that keep and break each norm, the fix (dry run, --apply, twice)
and the scaffold from flags and JSON. In a project: `shtuk check` runs the three project checks.

## Where the boundary is

- Here: the format of a contour and a phase, the collection of contours, the checks of states, of the integrity of a contour and of moves.
- The contours themselves (tasks, decisions, bugs ...) are brought by the layer packages: each puts its own in `<layer>/contours/`.
- A board by states and a diagram of a contour are lenses; the package does not carry them yet.
- A state that is computed from data (overdue, done) is never a contour.

All three checks live in this package: `c01_states.ts`: the state of a record is a phase of its contour (CNT-R01); `c02_contour.ts`: the contour is whole (CNT-R02); `c03_moves.ts`: the move is allowed (CNT-R03). The move check looks at one step: from the last git commit to the working copy. The checks take the shared part of parsing from the package `collections` (it lies next to it in `.shtukbase/packages/`).

## Examples

```
$ bun ../contours/actions/new-contour.ts --collection /tasks/tasks --phases todo,doing,done --apply
$ bun contours/actions/doctor.ts tasks
```

## Related

- `collections`: the records whose states the contours give; `frame`: the layers that bring contours.
- `std-standard`: the kit the check, the fixes, the scaffold and the doctor are built on.

## Sources

- `shtuks/projects/shtukbase-standard/concepts/contour-transition.md` and the pages beside it: the words contour, phase
  and move, as the desktop application and the Factory already used them.
- `collections`: the reading of pages the checks share; `std-standard`: the kit of the check, the fix and the scaffold.
- No outside document was used and no code was copied.
