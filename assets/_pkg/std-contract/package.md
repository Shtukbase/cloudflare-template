---
type: Package
format: 1
id: std-contract
version: 1.0.13
title: "Contract standard"
icon: icon.svg
description: "How a contract is made: a standard with a conformance suite that every follower runs through its adapter, and the relations of contracts (extension, bundle, family). Holds the one conformance runner."
requires: {std-standard: ^1.0.0}
follows: [std-package@^1, std-standard@^1, hooks@^0.1.0]
standard:
  name: contract
  page: packages/conventions/contract
  check: standard/check.ts
  level: check
hooks:
  - {name: contract-check, event: pre-commit, run: hooks/pre-commit.ts, norm: /norms/rules/std-contract/CT-R01.md, timeout: 20}
---

# Contract standard

## What it is

The kind standard for contracts. A package that lists `std-contract@^1` in `follows` has the role `contract`: it
exports a typed surface in `src/`, a suite in `conformance/suite.ts` that exports `cases`, and rule pages for the
norms the cases prove. Its followers (implementations) run the suite through an adapter. It holds the one
conformance runner, `lib/runner.ts`, that `std-implementation` and `shtuk conform` call.

## Why it exists

On 2026-12-02 the repository had fifteen contracts and no common way to prove one. Four exported a suite, eight kept
cases that tested only their own examples, three had none, and not one of the packages under the six contracts that
asked for an adapter had an adapter. Such a contract promises that one follower can stand in for another, and nobody has
looked. Now there is one form of a case, one adapter for each follower and one runner that `ready`, the commit check and
a person all use. The measure is the pairs of contract and follower the runner has judged.

What a follower must give is `std-implementation`. A standard that is judged by reading files, with nothing to run,
needs only `std-standard`.

## File map

- `lib/suite.ts`: the shapes of a case and an adapter, and the helpers `equal`, `refuses` and
  `refusal` (the error of the contract's class with its code).
- `lib/runner.ts`: `runSuite({contractDir, followerDir, roots})`, the runner of checks.md section 4 with extensions
  and bundles; by hand `bun lib/runner.ts <contract> <follower>`.
- `standard/check.ts`: CT-R01 to CT-R09; `actions/fix-cases.ts` (fix), `actions/new-contract.ts` (scaffold),
  `actions/doctor.ts`; `hooks/pre-commit.ts`; `judges/contract.md` (CT-J01); `lib/scaffold.ts`: a new contract.
- `pages/packages/conventions/contract.md`: the brief; `pages/norms/rules/std-contract/`: the rule pages.
- `test/`: the runner against `contract-store` and its followers and against throwaway extensions and bundles; the
  check on contracts that keep and break each norm.

## Start here

A new contract: `shtuk new contract contract-<name> --family <f> --apply`. It is laid whole: an interface, five cases, a follower in
memory that passes them, and the ways to break it, each found by its case. Read `lib/suite.ts`, then what was laid. Run
`bun lib/runner.ts ../contract-store ../store-files` from this folder.

## Conventions

- The id of a case is stable, because a finding is known by it; a refused request has `refused` in the id.
- A case names the norm it proves, and every norm that code can prove has a case.
- What only some followers can do is a feature: the case says `needs`, the adapter lists `features`, and the runner counts
  the case as skipped for the others.
- One contract followed is an extension, two or more are a bundle. A contract never names a follower.

## Checks

`bun test` here. `bun standard/check.ts <contract-folder>` judges one contract by hand.

## Examples

A case, as in `contract-store`:

```ts
{
  id: 'store.get-missing',
  norm: 'STORE-R01',
  expects: 'get of a path nobody wrote returns null',
  async run(store) {
    equal(await store.get('/missing.md'), null, "get('/missing.md')");
  },
}
```

`bun lib/runner.ts ../contract-store ../store-files` prints one line of JSON that begins with
`{"protocol":1,"contract":"contract-store","follower":"store-files","cases":{"run":6,"passed":6,"skipped":0}`.

## Related

- `std-standard`: the kit this standard extends.
- `std-implementation`: judges a follower by running this runner.
- `shtuks/projects/shtukbase-standard/specs/package-format-v1/checks.md`, section 4, and
  `shtuks/projects/shtukbase-standard/specs/contract-graph/index.md`, sections 2 and 4.

## Sources

- `shtuks/projects/shtukbase-standard/research/ecosystem-audit-2026-12-02/a-format-and-tool.md`, section 2: the fifteen
  contracts and the shapes of their suites.
- `shtuks/projects/shtukbase-standard/specs/package-format-v1/checks.md`, section 4: the case, the adapter and the
  runner.
- `shtuks/projects/shtukbase-standard/specs/contract-graph/index.md`: extension, bundle and the seventeen families; how
  other systems relate interfaces is in `approaches.md` beside it.
- `contract-store`: the first suite written this way. No code was copied from outside.
