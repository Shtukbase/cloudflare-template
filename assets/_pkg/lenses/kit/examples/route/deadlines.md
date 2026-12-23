---
type: Collection
title: "Deadlines"
icon: "⏳"
description: "The dates that cannot be moved, or after which something is lost."
itemType: Deadline
items: {mode: path, path: /deadlines, recursive: false}
writeTo: /deadlines
properties:
  description: {kind: text, label: "Gist", required: true}
  statement: {kind: text, label: "Text"}
  order: {kind: number, label: "Order"}
  kind:
    kind: select
    label: "Kind"
    required: true
    options:
      - {name: hard, label: "Hard", color: orange}
      - {name: soft, label: "Soft", color: gray}
---

A deadline is a record of its own, not a field of a step: several steps rest on one date, and on the [route map](/route.html) the dashed
arrows show it. The title starts with the date.
