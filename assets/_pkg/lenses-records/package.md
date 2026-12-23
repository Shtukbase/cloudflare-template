---
type: Package
format: 1
id: lenses-records
version: 0.1.7
title: "Record lenses"
description: "Table and board views for collections and a reading view for records."
icon: icon.svg
requires: {layout-basic: ^0.1.7, components-kit: ^0.1.0, reference-values: ^0.1.0, contract-app: ^0.1.3, html-app-kit: ^0.1.0}
targets: {browser: ready}
contributes:
  - {lens: table, file: lens/table.html, title: "Таблица", for: Collection}
  - {lens: board, file: lens/board.html, title: "Доска", for: Collection}
  - {lens: record, file: lens/record.html, title: "Запись", for: Record}
follows: [std-package@^1, std-implementation@^1, lens-spec@^0.1.0, contract-app@^0.1]
---

## What it is

Three pages over the records of a space: a table and a board of a collection, and one record with its fields and text. They are
Apps: a record is added on the table and the board and changed on its own page.

## Why it exists

A space that has records and no desktop application still needs to show and change them. These pages do it in any layout with frames, with
no build step. The measure is that a person adds, edits and resolves a conflict without leaving the browser.

## File map

- `lens/table.html`, `lens/board.html`, `lens/record.html`: the pages; `lens/views.js`: the head they share and a new record;
  `lens/markdown.js`: the text of a record; `lens/lens.css`: their look.
- `conformance/contract-app.adapter.ts`: the pages in front of a host with two leads; `test/`: the counts and the Markdown.

## Start here

Install the package in a space and open a collection. `README.md` tells what each page shows.

## Conventions

- A field is changed in place, with the revision that was read; on a conflict the person chooses the new version or their own.
- Values of records reach the page as text; the body goes through `lens/markdown.js`, which escapes it.
- What is indented under an item of a list, and what is quoted with `>`, stands inside it, so a list in a note is no part of the list the note is in.
- The words of the pages follow the language of the page (`shtuk.lang`): Russian or English. A Russian space keeps its words.
- A collection may ask for an answer before a text leaves. `approval:` in its file puts the text on a card with buttons
  while the record is in the waiting state:
  `approval: {text: draft, title: Answer to the client, to: contact, waiting: {status: check}, approve: {label: Approve and send, set: {status: sent}}, return: {label: Return to the agent, set: {status: draft}}}`.
  `text` and `to` name fields (`text: body` is the text of the page); a button writes the values of its `set`.

## Checks

`bun test`, and in Chrome `bun ../std-contract/lib/runner.ts ../contract-app .`

## Examples

The address `lens/record.html?path=/leads/acme.md&theme=dark` in a frame of a layout shows one lead in the dark theme.

## Related

`layout-basic`: the host and the client `lens.js`. `lens-collection`: a collection with saved views and renderers. `lens-spec`: how a lens is
written. `contract-app`: how it behaves.

## Sources

- `layout-basic`: the messages and the actions of the host.
- `reference-values`: how values are shown in the reader's language.
