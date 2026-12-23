---
type: Collection
title: "Tasks"
icon: "✅"
description: "What to do by hand before a step can happen."
itemType: Task
items: {mode: path, path: /tasks, recursive: false}
writeTo: /tasks
properties:
  description: {kind: text, label: "Gist", required: true}
  statement: {kind: text, label: "Text"}
  order: {kind: number, label: "Order"}
  status:
    kind: select
    label: "State"
    required: true
    options:
      - {name: todo, label: "To do", color: gray}
      - {name: waiting, label: "Waiting for an answer", color: yellow}
      - {name: done, label: "Done", color: green}
---

One task is one page. A step names the tasks it cannot happen without in its field "Do beforehand". The [route map](/route.html) shows only
such tasks: [Print the photos after the trip](/tasks/photo-prints.md) belongs to no step and is not on the map.
