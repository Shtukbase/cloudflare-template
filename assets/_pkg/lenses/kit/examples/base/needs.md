---
type: Collection
title: "Why"
icon: "🎯"
description: "Why we have a garden."
itemType: Need
items: {mode: path, path: /needs, recursive: false}
writeTo: /needs
properties:
  description: {kind: text, label: "Gist"}
  statement: {kind: text, label: "Text"}
  art: {kind: text, label: "Picture"}
  order: {kind: number, label: "Order"}
  servedBy: {kind: relation, collection: /beds, label: "What serves it"}
---

Why we have a garden. The field "What serves it" leads to a [bed](/beds.md); on the map it is an arrow.
