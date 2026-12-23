---
type: Package
format: 1
id: contract-editor
version: 0.1.0
title: "Editor contract"
icon: icon.svg
description: "One interface for every editor of a page's text: Markdown in, Markdown out. With the runtime that opens a page for writing, saves it, joins two people's changes and asks only when both changed the same lines."
requires: {std-standard: ^1.0.0, std-contract: ^1}
follows: [std-package@^1, std-standard@^1, std-contract@^1]
standard:
  name: editor
  page: ui/conventions/editor
  suite: conformance/suite.ts
  level: strict
---

# Editor contract

## What it is

The agreement between a place where people write and the pages that need one. An editor gets Markdown and says Markdown; it knows nothing
of files, revisions or other people. The runtime beside it knows all of that once, for every editor and every lens that writes: it opens a
page of the space, saves after a pause, reads the newer text when somebody else wrote, and joins both.

## Why it exists

For a team that writes in one space: meeting notes, a wiki, the text of a site. One person wants to see the signs of Markdown, another
wants a page that looks like a letter, and an agent writes into the same file at night. Today the choice of an editor is the choice of a
product: Notion, Google Docs or a CMS each keep the text in their own form, and to change the editor means to move the pages. Here the
page stays a Markdown file and the editor is a package that can be swapped for the next page.

It also takes the most dangerous part away from whoever builds a screen: a save over somebody else's words. The number to watch is how
many saves end in a question to a person; two people in different paragraphs are never asked.

## File map

- [Runtime](runtime/editor.js): `window.shtukEditors`, one classic script for a page and for Bun. [Look](runtime/editor.css) of the
  state line and of the text field.
- [Types](src/index.ts): the editor, the open page, the runtime.
- [Suite](conformance/suite.ts): twelve cases, EDT-R01 to EDT-R12. The browser with a person's hands is in the package
  `html-app-kit` (`src/editor.ts`): its `editorAdapter` makes an adapter of three lines.
- [Broken editors](conformance/fake/broken.js): one fault for each norm, which the suite must find.
- [Convention](pages/ui/conventions/editor.md): how an editor package is made. `pages/norms/rules/contract-editor/`: one page per norm.

## Start here

To write an editor: [the convention](pages/ui/conventions/editor.md). To put one on a screen, load `runtime/editor.js` and

```js
const page = shtukEditors.page({ call: shtuk.call, path: shtuk.path });
shtukEditors.bar(document.getElementById('state'), page);
await page.open();
const view = await shtukEditors.get('plain').mount(place, { markdown: page.body(), change: page.write, label: 'Text of the page' });
page.on('newer', (now) => view.set(now.body));
shtuk.on('changed', () => page.refresh());
```

## Conventions

- **One save at a time.** A save carries the revision that was read. What is typed meanwhile goes out after it.
- **Two changes are joined line by line.** Changes in different lines are both kept, also when the lines touch. The same line changed in
  two ways is a question: *Keep mine* or *Take theirs*. Until it is answered nothing is written. The answer is about those lines
  only: what one of the two wrote elsewhere stays with either. Two lines put in at one place are a
  question too, unless the page is a list of data and says `both: true`.
- **A refusal keeps the words.** The state `failed` shows the words of the host; the next key or *Try again* saves again.
- **Nothing is written that nobody changed**: opening, a word taken back, the same value again.
- **Header fields** go through the same page (`field(name, value)`), and are saved without touching the text.
- **`fence(body, languages)`** finds a block of code in a page and gives the page with another text in it. Drawings kept as text
  (`lens-diagram`, `lens-whiteboard`) stand on it.
- The editors of a space are the lenses `for: PageEditor` (`offered`, `load`). `plain` is always there.

## Checks

`bun test` proves the runtime without a screen: 5,000 random pairs of texts, a page two people write on. The test of `html-app-kit` plays
the suite in Chrome on `plain` and on the twelve editors broken on purpose. `bun ../std-contract/lib/runner.ts . <follower>` judges one follower.

## Examples

```ts
import './runtime/editor.js';

const base = 'Pumps\n\nOrder two.\n\nCall Ann.\n';
const { text, clashes } = shtukEditors.merge(base, base.replace('two', 'three'), base.replace('Ann', 'Bob'));
console.log(JSON.stringify(text), clashes); // "Pumps\n\nOrder three.\n\nCall Bob.\n" 0
```

Both change the number: `clashes` is 1, `text` has mine, and the page waits for a person.

## Related

The package `lens-page-editor` is the screen that uses it and brings the editor `blocks`.
`lens-spec`: the frame it runs in. `contract-app`: what a page that writes must keep.
`contract-code-editor` opens a file at a line in the editor of a developer and is another thing; `contract-docs` is a document in
somebody else's editor.

## Limits

- Joining is by lines. A paragraph written as one long line and changed by two people at its two ends is a question.
- People do not see each other's carets. Live writing together needs a server that both are connected to.
- A page the space gives without a revision is opened to read.

## Sources

Read on 2026-12-22:

- The types and the behaviour of [CodeMirror 6](https://www.npmjs.com/package/@codemirror/view) and
  [Milkdown 7](https://www.npmjs.com/package/@milkdown/kit) (both MIT): what two very different editors need from a host. Both were built into
  a script and played through the suite before the contract was fixed. CodeMirror kept all eleven cases it can. Milkdown broke EDT-R07 as it
  comes, because it loads every picture of the page. Neither is part of this package.
- [node-diff3](https://www.npmjs.com/package/node-diff3) (MIT): the joining was compared with it on 60,000 random texts. It never asked where
  `node-diff3` did not; where neither asked, the text differed twice; it joins changed lines that touch, where `node-diff3` asks.
- The difference algorithm of Myers (1986) finds the changed lines. Written anew, no code taken.
- `contract-collection-view` of ours: the pattern of a register in a classic script. `html-app-kit`: the browser with a person's hands.

Written anew: the runtime, because it must be one script without a build that runs in a sandboxed frame. No code was copied.
