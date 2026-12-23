---
type: Package
format: 1
id: layout-basic
version: 0.1.10
icon: icon.svg
title: "The basic layout"
description: "The app shell of a space in the browser: a top bar with the space name and a light/dark switch, a sidebar with the space tree, the lens area with lens tabs for a collection, and an empty right panel. Lenses run in sandboxed frames and talk to the shell through lens.js (window.shtuk). The shell loads once; a lens is swapped in only after it has drawn."
requires: {contract-layout: ^0.2.5, components-kit: ^0.1.0, style-desktop: ^0.1.0}
contributes:
  - {layout: shell.html, mode: shell, regions: [tabs]}
follows: [std-package@^1, contract-layout@^0.2.0, std-implementation@^1]
targets: {browser: ready}
---

# The basic layout

The layout package of the prototype cloud app. It brings no pages; its files are laid into
`.shtukbase/packages/layout-basic/` and served at `/_pkg/layout-basic/`.

- `shell.html`, `shell.css`, `shell.js`: the shell served at `/`. Slots: top (space name, theme),
  sidebar (the `tree`), main (the lens area; tabs of the Collection lenses above it), panel (right,
  hidden for now).
- `lens.js`: the client every lens links; it gives the page `window.shtuk` (`path`, `call`, `open`,
  `ready`, `on('changed')`, and `load('<package>/<file>')` for a script or a stylesheet that is needed only sometimes). In a frame it talks to the shell by `postMessage`; standalone it calls
  `POST /_api` itself. The language of a page is `shtuk.lang`: `?lang=` of the address, then the language of the
  space, then `ru`.
- `views.js`: for a lens that draws collection views through `contract-collection-view`. It gives `shtuk.views`: the
  words of the view bar in the language of the page (`texts`, and `textsFor(nouns)` with the noun of a collection in the
  count), a choice between the English and the Russian words of a lens (`words(en, ru)`), and the fields of a collection
  with the options of its phases and relations (`fields(properties)`).

## Which lens opens a page

The space itself (`/`) shows the lenses `for: Space` in the sidebar; a collection opens in the lenses `for: Collection`. Any other
page is offered the lenses for its own `type` (`for: Dashboard`), then those for any page (`for: Page`, the one called `page` first),
then the record's (`for: Record`). The first one opens, the rest are tabs above it.

A frame serves the lens it was opened for and nobody after it: when the page in it goes to another address, the shell stops
answering and shows a notice with a button that opens the lens again. How, and what a lens must not do: `contract-layout/README.md`,
"Lens protocol".

## How it stays fast

- The shell loads once. Navigation is `history.pushState` with `?path=<page>&lens=<id>`; back and
  forward work, a reload opens the same view.
- A lens loads in a hidden frame (`visibility: hidden`) and is swapped in after `shtuk.ready()` or
  after 800 ms. Until then the previous lens stays on screen, so nothing flashes.
- The last 6 frames stay alive, hidden; going back to them is instant. Hovering a sidebar row
  starts loading its lens; the other lenses of an open collection are loaded after it draws.
- The shell passes the theme in the frame URL (`&skin=calm&theme=dark`), so `lens.js` sets
  `data-skin` and `data-theme` on `<html>` before the first paint; later changes come as
  `{type: 'theme'}` messages.
- When the host advertises `_events`, the shell opens one stream per tab and sends each frame
  `{type: 'invalidate', paths, collections}`. The lens client delivers this to `invalidate` and to
  existing `changed` handlers. Frames re-read their data; no frame opens its own stream.
- Hosts without a stream use the existing five-second tree refresh. A `records.write` through
  the shell updates frames immediately. The sidebar is updated in place, row by row.
- Timings go to `window.__shellTimings` (`firstOpen`, `switches`) and `console.debug`.

## Test without a host

`bun apps/standard/packages/layout-basic/test/fake-host.ts` serves the shell, the kit, a fake
`/_api` with a "Заявки" collection and a demo lens (or `lenses-records` when it exists).
