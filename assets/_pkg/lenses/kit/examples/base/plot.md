---
type: Collection
title: "Plot"
icon: "🏡"
description: "What the plot consists of."
itemType: PlotPart
items: {mode: path, path: /plot, recursive: false}
writeTo: /plot
properties:
  description: {kind: text, label: "Gist"}
  statement: {kind: text, label: "Text"}
  art: {kind: text, label: "Picture"}
  order: {kind: number, label: "Order"}
  parent: {kind: relation, collection: /plot, label: "Part of"}
---

What the plot consists of. The field "Part of" builds a tree: on the map, to the right of a part stands what is part of it.
