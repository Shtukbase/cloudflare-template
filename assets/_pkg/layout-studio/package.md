---
type: Package
id: layout-studio
version: 0.1.0
icon: icon.svg
title: "The studio layout"
description: "A richer app shell of a space: pages open as tabs, the main area splits in two, and a resizable right panel holds lenses that packages contribute to the panel slot. Lenses are the same as in layout-basic and link its lens.js."
requires:
  layout-basic: "^0.1.0"
contributes:
  - {layout: shell.html}
settings:
  - {key: tabs, kind: bool, label: "Вкладки", default: true}
  - {key: panel, kind: bool, label: "Правая панель", default: true}
  - {key: sidebarWidth, kind: select, label: "Ширина боковой панели", default: normal, options: [narrow, normal, wide]}
---

# The studio layout

A second layout package, to see how a complex shell behaves. Lenses do not change: they link
`/_pkg/layout-basic/lens.js` and work in both layouts. The full description, the URL format and
the contract additions are in `README.md`.
