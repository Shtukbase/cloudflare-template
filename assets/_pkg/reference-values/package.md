---
type: Package
format: 1
id: reference-values
version: 0.1.3
title: Reference values and facts
description: Shared display for money, source-zone dates, power and regions, and the provenance type for facts.
follows: [std-package@^1]
---

## What it is

Shared formatting for lenses and agent tool results. A fact carries its provenance and the outcome of looking up the value.

## File map

- `values.js` exposes `ShtukValues` to a classic browser script or a Bun side-effect import.
- `fact.ts` exports `Fact<T>` and `Source`.

## Start here

Declare `requires: {reference-values: ^0.1.1}`. In lenses, load `/_pkg/reference-values/values.js` with the space base prefix. In Bun actions, use `import '@shtukbase/standard/reference-values/values.js'` and `import type { Fact } from '@shtukbase/standard/reference-values/fact.ts'`.

## Conventions

Money is `{amount, currency}` in major units with an ISO 4217 code. A calendar date is `YYYY-MM-DD`. An instant uses `{date, timeZone}` with an ISO timestamp carrying an offset and an IANA display zone. Power uses `{amount, unit}` with watts and SI prefixes (`mW`, `W`, `kW`, `MW`, `GW`). Use `{regionCode}` with an ISO country or subdivision code. The built-in RU dictionary provides Russian and English subdivision names from Unicode CLDR 48 (see `LICENSE-CLDR`). Add other countries by the same country → locale → subdivision code pattern, or pass a project map such as `{'CA-ON': 'Ontario'}`. Unknown codes have no shared display value.

Use `ShtukValues.formatAnswer(markdown, {locale, fieldLabels, allowedWords, regionLabels, rejectLatin})` for prose. It recognizes explicit currency codes beside amounts, ISO dates, ISO instants with either an offset or a bracketed IANA source zone, power units, known subdivision codes, and country codes written as `[region:CC]`. Use an explicit currency code in prose where a symbol is ambiguous. Formatting preserves Markdown link targets and code. The locale policy still checks visible code. Russian defaults to rejecting Latin words except approved terms and shared value displays. Supply field labels to replace known identifiers and use an empty label to reject a known identifier. On policy failure the result has `text: null` and a list of violations. Render `answerRejection(locale)` instead of the raw reply.

Store facts inline or as pages with `type: Fact`. Each fact has `source: {name, url?, fetchedAt}`, where `fetchedAt` is an ISO instant. `sourceStatus` is `ok`, `unavailable`, or `no_data`. Only `ok` carries a `value`. Record technical diagnostics in the run log.

## Checks

Run `bun test` in this package.

## Examples

`ShtukValues.money(1200, 'USD', 'en-US')` yields `$1,200.00`.

```yaml
type: Fact
source: {name: Public register, url: https://example.org/register, fetchedAt: "2026-11-30T10:00:00Z"}
sourceStatus: ok
value: {amount: 1200, currency: USD}
```

## Related

The `lenses-records` package uses `ShtukValues.field` for cells. The `chat` package includes the same displays in structured tool results while preserving their source values.
