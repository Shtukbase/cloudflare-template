---
type: Collection
title: "Plants"
icon: "🌱"
description: "What grows on the beds."
itemType: Plant
items: {mode: path, path: /plants, recursive: false}
writeTo: /plants
properties:
  description: {kind: text, label: "Gist"}
  statement: {kind: text, label: "Text"}
  art: {kind: text, label: "Picture"}
  order: {kind: number, label: "Order"}
  bed: {kind: relation, collection: /beds, label: "Bed"}
  mark:
    kind: select
    label: "Mark"
    options:
      - {name: later, label: "Not sown yet", color: gray}
---

What grows. The field "Bed" puts a plant into the "What grows" frame and draws an arrow to the bed; the field "Mark" is a chip on the card.
