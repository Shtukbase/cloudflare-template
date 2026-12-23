---
type: Package
format: 1
id: shtukbase-ui-html
version: 0.3.36
icon: icon.svg
title: "The shtukbase-ui-html component library"
description: "The Shtukbase components in plain HTML and CSS: the shadcn set and our composites (record card, property row, details card, empty state, tree item, toolbar, search field, status dot, settings group), the package card with its presets, areas, the package grid, the settings bar, the peek and the collection views (the view chrome, the table and the board, as the window draws them, and the gallery); every state and data state, long text never overflows; CSS on the token contract only, so any style fits."
requires:
  design-tokens: "^0.2.0"
  shtukbase-icons: "^0.2.0"
  design-components: "^0.1.0"
  std-wcag: "^0.1.0"
follows: [std-package@^1, design-components@^0.1.0, std-wcag@^0.1]
settings:
  - {key: CHROME, kind: text, label: "Path to a headless Chrome or Chromium for the overflow test (default: the macOS app or one on the PATH)", env: CHROME}
contributes:
  - {page: attachment, file: pages/design/shtukbase-ui-html/components/composite/attachment/attachment.html}
  - {page: input-group, file: pages/design/shtukbase-ui-html/components/composite/input-group/input-group.html}
  - {page: item, file: pages/design/shtukbase-ui-html/components/composite/item/item.html}
  - {page: listing-header, file: pages/design/shtukbase-ui-html/components/composite/listing-header/listing-header.html}
  - {page: message, file: pages/design/shtukbase-ui-html/components/composite/message/message.html}
  - {page: collection-view, file: pages/design/shtukbase-ui-html/components/block/collection-view/collection-view.html}
  - {page: toast, file: pages/design/shtukbase-ui-html/components/composite/toast/toast.html}
  - {page: view-board, file: pages/design/shtukbase-ui-html/components/block/view-board/view-board.html}
  - {page: view-gallery, file: pages/design/shtukbase-ui-html/components/block/view-gallery/view-gallery.html}
  - {page: view-table, file: pages/design/shtukbase-ui-html/components/block/view-table/view-table.html}
actions:
  - name: build
    run: actions/build.ts
    on: [install, update]
    title: "Join the component CSS into ui.css and write the demo page (/design/shtukbase-ui-html/)"
  - name: format
    run: checks/format.ts
    check: true
    norm: /norms/rules/shtukbase-ui-html/SUI-R01.md
    title: "Every component file has a valid header and a template for each state and status"
  - name: tokens-only
    run: checks/tokens-only.ts
    check: true
    norm: /norms/rules/shtukbase-ui-html/SUI-R02.md
    title: "Component CSS takes colours, radii and shadows only from the token contract"
  - name: fresh
    run: checks/fresh.ts
    check: true
    norm: /norms/rules/shtukbase-ui-html/SUI-R03.md
    title: "ui.css is rebuilt from the component CSS"
---

# The shtukbase-ui-html component library

## What it is

The Shtukbase look as a component library in plain HTML and CSS: what the owner tuned in the package-map mock (the even card
edge, hover that changes only the shadow, chips with a grey outline, icon left on the title's cap line, the Basic card with
its faint tint and light from under it, cover finishes, group backgrounds, the compact settings bar) becomes components with
fixed ids, states and controls. The CSS reads only the token contract (`/design/contract.md` of `design-tokens`), so the
library takes any style: `shtukbase-style` by default, any shadcn theme as well.

### Where the boundary is

- No JavaScript: states are attributes (`data-hover`, `data-focus` for a still picture; the real `:hover` and `:focus-visible`
  look the same), controls are `data-<control>` attributes and `--<id>-<control>` custom properties. Presets are bundles of
  attributes; the explore kit or the React library sets them.
- Icons are content: the library draws the sticker rim, never a plate (SBS-R06), and not the icon. Turning an icon into style 79 is the
  style's business.
- Dialogs, menus, popovers and tooltips are their surfaces: opening and placing them is the page's (a native `<dialog>`,
  Radix, any positioning).
- Text never overflows: `bun test` draws every state and every control value with long Russian text in a narrow cell in
  headless Chrome and fails on any text that leaves its box (`lib/overflow.ts`).

- The list row, the message, the file card and the framed text field (`item`, `message`, `attachment`, `input-group`)
  carry the names and parts of shadcn/ui; chats, lists of news and mail draw with them.

## Why it exists

Whoever builds a page, a lens or a letter of a report here needs a card, a table or a field that looks like the rest of
Shtukbase. Without the library each page drew its own, and they differed in edges, greys and states nobody had thought of:
empty, loading, broken, long Russian text. The measure is the number of states that break when they are looked at in a
browser: none of 868 for access (WCAG 2.2 AA), in the light and in the dark.

## File map

- `pages/design/shtukbase-ui-html.md`: the library page.
- `pages/design/shtukbase-ui-html/components/<level>/<id>/<id>.html` and `<id>.css`: one component, its header, a `<template>` per state and status.
- `pages/design/shtukbase-ui-html/components/block/view-gallery/view-gallery.html`: the gallery view; beside it `view-table`, `view-board` and `collection-view`.
- `pages/design/shtukbase-ui-html/ui.css` and `demo.html`: built by `actions/build.ts`; do not edit by hand.
- `ui.css`: the same file where a space serves it; a lens links `../../shtukbase-ui-html/ui.css` (what is in `pages/` is laid into the project and
  is not served with the package).
- `lib/` (`build.ts`, `components.ts`, `demo.ts`, `tokens.ts`, `overflow.ts`) and `checks/` (`format.ts`, `tokens-only.ts`, `fresh.ts`): the build and the checks.
- `test/`: `ui.test.ts`, `overflow.test.ts` and `wcag.test.ts`; `conformance/wcag.ts`: the pictures the last one looks at.

## Start here

The `build` action runs by itself after install and update and writes everything below. Open `/design/shtukbase-ui-html/demo.html`
(double click) to see every component in every state; the library page `/design/shtukbase-ui-html.md` tells how a component is
written and how controls become attributes. For the collection views, start from `view-gallery`
(`components/block/view-gallery/view-gallery.html`), `view-table`, `view-board` and the chrome `collection-view`. In React,
use [shtukbase-ui-react](/design/shtukbase-ui-react.md), which draws the same classes and imports `ui.css`.

### What it installs

- `/design/shtukbase-ui-html.md`: the library page: how a component is written, how controls become attributes, the presets.
- `/design/shtukbase-ui-html/components/<level>/<id>/<id>.html` and `<id>.css`: 45 components besides the shell: primitives `button`, `badge`,
  `chip`, `icon-plate`, `kicker`, `input`, `select`, `switch`, `slider`, `swatches`, `avatar`, `checkbox`, `label`, `progress`, `radio-group`, `separator`, `skeleton`, `textarea`, `tooltip`, `status-dot`;
  composites `card`, `package-card`, `field`, `accordion`, `alert`, `breadcrumb`, `command`, `dialog`, `dropdown-menu`, `popover`, `table`, `tabs`, `toast`; ours `record-card`, `property-row`, `details-card`, `empty-state`, `tree-item`, `toolbar`, `search-field`, `settings-group`; blocks `area`, `package-grid`,
  `settings-bar` and `peek`.
- `/design/shtukbase-ui-html/components/shell/<id>/`: `sidebar`, `panel`, `panel-section`, `collapsible`, `scroll-area`,
  `sheet`, and the page forms `layout-document`, `layout-grid`, `layout-catalog`, `layout-canvas`.
  A [lens layout](/ui/conventions/layout.md) arranges these parts.
- `/design/shtukbase-ui-html/ui.css` (built): every component's CSS joined.
- `/design/shtukbase-ui-html/demo.html` (built): every component in every state and every control value, and a package map
  made of the components; opened with a double click.
- `/design/shtukbase-ui-html/demo-tokens.css`: the values of `shtukbase-style`, used by the demo only when no style is
  installed (`shtukbase-style` overrides them).
- Norms SUI-R01 (the component format), SUI-R02 (tokens only), SUI-R03 (ui.css is fresh) with their checks.

`design-components sync` turns the headers into the pages `/design/components/<id>.md`; the lenses of `design-lenses` show
them; `shtukbase-ui-react` renders the same markup and classes in React and imports `ui.css`.

## Conventions

- A component file starts with a header (`id`, `title`, `level`, `description`, `parts`, `states`, `status`, `controls`, `cssProperties`) and holds one `<template data-state="…">` for each state and status.
- Colours, radii and shadows come only from the token contract; no hard-coded values, so light and dark both hold.
- Controls are `data-<control>` attributes and `--<id>-<control>` custom properties; the gallery uses `data-position`, `data-size`, `data-width`, `data-chips`, `--view-gallery-size` and `--view-gallery-width`.
- The card is one click target: the title button stretches over the card, so a corner control (a pin) sits above it.
- Text in a colour takes the `-ink` step of the hue; a bright fill under white text goes one step deeper. A chosen card says
  `aria-current="true"`: `aria-selected` is for rows, tabs and options.
- Long text wraps or is cut with an ellipsis; it never leaves its box.
- After editing a component run `build`; `ui.css` and `demo.html` are generated.

## Checks

- `bun test` in the package folder: `test/ui.test.ts` (headers, states, build) and `test/overflow.test.ts` (no text leaves its box
  with long Russian text in a narrow cell). The overflow test needs a headless Chrome or Chromium: the macOS app, one on the PATH,
  or its path in the optional setting `CHROME`.
- `test/wcag.test.ts` holds [WCAG 2.2 AA](/ui/conventions/wcag.md): every state and control value, in the light and the dark theme, in the
  same browser (`std-wcag`): contrast, names, roles, the focus, the size of what is pressed.
- `format` (SUI-R01): every component file has a valid header and a template for each state and status.
- `tokens-only` (SUI-R02): component CSS takes colours, radii and shadows only from the token contract.
- `fresh` (SUI-R03): `ui.css` is rebuilt from the component CSS; run `build` after editing a component.
- `bun standard/check.ts <folder>` of `std-package` judges the page itself (PKG-R02, PKG-R07).

## Examples

The gallery with the picture at the left, as in the `left` state of `components/block/view-gallery/view-gallery.html`:

```html
<div class="view-gallery grid min-w-0" data-slot="view-gallery" data-position="left" data-size="104" data-width="336"
     data-chips="" role="list" aria-label="People"
     style="--view-gallery-size: 104px; --view-gallery-width: 336px; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--view-gallery-width)), 1fr)); gap: 12px">
  <!-- one data-slot="view-gallery-card" role="listitem" per record: art, body (title button, description, tags) -->
</div>
```

Settings of a view: `position` top, left or hidden; `size` 56, 80, 104 or 120; `width` 224, 280, 336 or 400; `chips` on or off; `compact`. Open the demo at `/design/shtukbase-ui-html/demo.html` to see each value; the page `collection-view` shows the gallery inside the view chrome.

## Related

- [shtukbase-ui-react](/design/shtukbase-ui-react.md): the same components in React; it draws the classes of this library.
- `design-tokens`: the token contract the CSS reads; `shtukbase-icons`: the stickers; `design-components`: turns the headers into pages.
- `contract-collection-view` (`/ui/conventions/collection-view.md`): the contract the collection views follow.
- [Lens layout](/ui/conventions/layout.md): how the shell parts are arranged.
- Norms: `/norms/rules/shtukbase-ui-html/SUI-R01.md`, `SUI-R02.md`, `SUI-R03.md`.

## Sources

- `shtuks/projects/shtukbase/assets/logo/package-map/`: the mock the owner tuned; the forms of the cards, chips and covers.
- https://ui.shadcn.com/docs/components: the names, parts and variants of the common components; the markup is ours.
- `design-tokens`, `shtukbase-icons`, `design-components`: the names of the colours, the stickers and the format of a component.
- `std-wcag`: what a state is asked in a browser.
