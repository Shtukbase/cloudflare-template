---
type: Collection
title: "Route"
icon: "🧭"
description: "The steps of the trip in order: moves, stays and checkpoints."
itemType: Step
items: {mode: path, path: /steps, recursive: false}
writeTo: /steps
properties:
  description: {kind: text, label: "Gist", required: true}
  statement: {kind: text, label: "Text"}
  when: {kind: text, label: "When", required: true}
  order: {kind: number, label: "Order"}
  stage:
    kind: select
    label: "Stage"
    required: true
    options:
      - {name: before, label: "Mosswick: before leaving", color: orange}
      - {name: out, label: "The way there", color: blue}
      - {name: highmere, label: "Highmere", color: green}
      - {name: back, label: "The way back", color: purple}
      - {name: after, label: "Mosswick: after", color: gray}
  kind:
    kind: select
    label: "What it is"
    required: true
    options:
      - {name: move, label: "Move", color: blue}
      - {name: stay, label: "Stay", color: green}
      - {name: checkpoint, label: "Checkpoint", color: red}
  status:
    kind: select
    label: "State"
    required: true
    options:
      - {name: plan, label: "As planned", color: gray}
      - {name: tbc, label: "To confirm", color: yellow}
      - {name: booked, label: "Booked", color: blue}
      - {name: done, label: "Done", color: green}
  next: {kind: relation, collection: /steps, label: "Next"}
  deadline: {kind: relation, collection: /deadlines, multiple: true, label: "Deadline"}
  task: {kind: relation, collection: /tasks, multiple: true, label: "Do beforehand"}
  payment: {kind: relation, collection: /payments, multiple: true, label: "To pay"}
---

A step is one move, one stay or one checkpoint. The field "Next" joins the steps into one path: on the [route map](/route.html) it is the blue
arrow, and the road reads along it from the first step to the last. The field "Stage" puts a step into its region; the title starts with the
day and the hour, so the map is a timeline even when the cards show names only.

The fields "Deadline", "Do beforehand" and "To pay" lead to the [deadlines](/deadlines.md), [tasks](/tasks.md) and [payments](/payments.md) the step
depends on; the map shows only those that some step points to.
