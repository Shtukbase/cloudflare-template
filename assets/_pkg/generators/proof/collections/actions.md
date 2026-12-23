---
type: Collection
title: Actions
icon: "⚙️"
itemType: Action
items: {mode: path, path: /actions, recursive: false}
writeTo: /actions
properties:
  kind: {kind: select, label: Kind, required: true, options: [{name: program, label: Program, color: gray}, {name: agent, label: Agent, color: blue}, {name: assistant, label: Assistant, color: green}, {name: specialist, label: Specialist, color: orange}, {name: harness, label: Harness, color: purple}, {name: model, label: Model, color: red}, {name: cloud, label: Cloud, color: yellow}, {name: move, label: Move, color: pink}, {name: set, label: Set, color: brown}, {name: create, label: Create, color: gray}, {name: task, label: Task, color: blue}, {name: notify, label: Notify, color: green}, {name: wake, label: Wake, color: orange}]}
  path: {kind: text, label: Path}
  command: {kind: text, label: Command}
  agent: {kind: text, label: Agent}
  timeLimit: {kind: number, label: Time limit}
  mode: {kind: select, label: Mode, options: [{name: manual, label: Manual, color: gray}, {name: auto, label: Auto, color: blue}]}
  status: {kind: select, label: Status, options: [{name: active, label: Active, color: gray}, {name: hold, label: Hold, color: blue}, {name: unclear, label: Unclear, color: green}]}
  effect: {kind: select, label: Effect, options: [{name: inside, label: Inside, color: gray}, {name: outside, label: Outside, color: blue}]}
  tier: {kind: select, label: Tier, options: [{name: cheap, label: Cheap, color: gray}, {name: medium, label: Medium, color: blue}, {name: strong, label: Strong, color: green}]}
  prompt: {kind: text, label: Prompt}
  to: {kind: text, label: To}
  field: {kind: text, label: Field}
  collection: {kind: text, label: Collection}
  message: {kind: text, label: Message}
  options: {kind: text, label: Options, multiple: true}
  block: {kind: checkbox, label: Block}
  where: {kind: select, label: Where, options: [{name: local, label: Local, color: gray}, {name: cloud, label: Cloud, color: blue}]}
views:
  - id: all
    name: All actions
    layout: table
    sorting: [{propertyId: title, direction: ascending}]
    properties: [{name: kind, visible: true}, {name: path, visible: true}, {name: command, visible: true}, {name: agent, visible: true}, {name: timeLimit, visible: true}, {name: mode, visible: true}, {name: status, visible: true}, {name: effect, visible: true}, {name: tier, visible: true}, {name: prompt, visible: true}, {name: to, visible: true}, {name: field, visible: true}, {name: collection, visible: true}, {name: message, visible: true}, {name: options, visible: true}, {name: block, visible: true}, {name: where, visible: true}]
  - id: by-kind
    name: By kind
    layout: board
    grouping: {by: kind}
    properties: [{name: path, visible: true}, {name: command, visible: true}, {name: agent, visible: true}]
generated: {by: generators/collection-from-schema, from: apps/standard/packages/automations-runner/schemas/action.schema.json, params: {icon: "⚙️", itemType: Action, out: apps/standard/packages/generators/proof/collections/actions.md, source: apps/standard/packages/automations-runner/schemas/action.schema.json}, hash: "7ba9dd4660232d19"}
---

One action of the automation language (`automations-runner`): a program, an agent, a model call, a move or a
notice. An automation names it in its reaction; whoever adds an automation writes the actions it needs.
This page is the proof of `generators/collection-from-schema` on `automations-runner/schemas/action.schema.json`.

Not fields (the schema holds them as nested data; they stay in the record's header): `schema`, `fields`.
