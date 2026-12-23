---
type: Package
format: 1
id: components-kit
version: 0.1.2
icon: icon.svg
title: "The kit components"
description: "The components package of the Shtukbase kit: the classes and blocks every page and lens uses (page base, header, chips, links, card, markdown, board, gallery, page column) and page.js for the light or dark theme. Uses only CSS variables; the values come from the space's style package."
requires: {}
contributes:
  - {components: components.css, script: page.js}
follows: [std-package@^1]
---

# The kit components

A **components package**: `components.css` holds the classes and blocks; every colour, shadow, radius and font in it
is a CSS variable that the space's **style package** defines (`style-desktop` by default, `style-calm` …).
`page.js` sets the light or dark theme of a page (`data-theme` on `<html>`, key `lx-theme`).

Pages link stable addresses only; the host serves this package's files there:

```html
<link rel="stylesheet" href="/_kit/components.css">
<link rel="stylesheet" href="/_kit/style.css">
<script src="/_kit/page.js"></script>
```

How the model works, the host mapping, the fallback outside a host and how the landing and the site connect:
`README.md` next to this file.
