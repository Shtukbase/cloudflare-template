# A route map: steps in stages, one path, and what the steps depend on

A guide for an agent that has to build a route map: one canvas where an ordered chain of steps reads as a timeline,
and under it stand the deadlines, tasks and payments that the steps depend on. It suits a trip, a move to another
city, a release, an event, an onboarding: anything that happens step by step in time.
A working example that can be copied whole is `apps/standard/packages/lenses/kit/examples/route/` (an invented trip,
the lens `examples/route/route.html`); in a project with the `lenses` package installed the kit, this guide and the
example lie in `.shtukbase/packages/lenses/kit/`. General information about lenses is in the
[README of the set](../README.md); every option of the canvas is described in ["A map on a canvas"](map.md), this
guide names only those a route needs. An area below is an entry of `regions` in the lens header.

## When to use it

- There is one chain of steps in time, and the question is "what happens after what, and what must be ready before
  each step".
- The chain divides into a few stages (three to six): before, the way there, the stay, the way back, after.
- There are tens of steps, not hundreds: every step is a card.
- Steps depend on records of other kinds (dates, tasks, payments, bookings), and one such record often serves
  several steps.

If the steps have no order, it is a board by status (`board`). If the subject is "what consists of what", it is the
[map](map.md). If there is no single path and the question is "what blocks what", see the variation below.

## What the records need

One collection of steps. A step is a move, a stay or a checkpoint (a border, a check-in, a gate, a review).

| Field | Type in the collection | What it gives on the map |
|---|---|---|
| `title` | — | the card's title; it starts with the day and the hour: "5 May, 10:00 · Port Varn → Skerra Landing" |
| `order` | `number` | the step's place in its stage, top to bottom; one numbering for the whole route |
| `stage` | `select` with `options` | the area the step stands in: one area per option |
| `kind` | `select` with `options` | a chip: a move, a stay, a checkpoint |
| `status` | `select` with `options` | a chip: as planned, to confirm, booked, done |
| `description` | `text` | one or two sentences under the title (the "Short" view) |
| `statement` | `text` | the full text (the "Detailed" view); it is worth repeating it in the record body |
| `when` | `text` | the time in words ("Tue 5 May · 10:00 → 14:20"); shown among the fields when the card is opened |
| `next` | `relation` to the same collection, one link | the path: an arrow to the following step |
| `deadline` | `relation`, `multiple: true` | dashed arrows to the dates that hold the step |
| `task` | `relation`, `multiple: true` | arrows to what has to be done beforehand; hidden at first |
| `payment` | `relation`, `multiple: true` | arrows to what has to be paid or booked; hidden at first |

An example record (`examples/route/steps/ferry-out.md`):

```yaml
---
type: Step
title: "5 May, 10:00 · Port Varn → Skerra Landing"
icon: "⛴️"
stage: out
kind: move
status: booked
when: "Tue 5 May · 10:00 → 14:20"
order: 3
description: "Four hours across the Grey Sound. Check-in closes half an hour before sailing."
statement: "The only day sailing. The ticket is booked both ways and shown on the phone at the ramp; check-in closes at 09:30 sharp. Lunch is on board: there is nothing to buy at Skerra Landing before the train."
next: /steps/train-out.md
deadline: ["/deadlines/ferry-check-in.md"]
task: ["/tasks/ferry-booking.md"]
payment: ["/payments/ferry.md"]
---
```

The supporting collections (deadlines, tasks, payments, or whatever the steps depend on in your subject) need little:
`title`, `description`, `statement`, `order` and one `select` for a chip (`kind`: hard or soft; `status`: to do,
waiting, done). They hold no link back to the steps: the step points to them.

Links in fields are a path from the base root with `.md`. The collection declares the fields in `properties`
(see `examples/route/steps.md`); without a declared `select` the chip shows the code instead of the label.

## Steps

1. **Stages.** Name three to six stages and write them as the options of the `stage` field. A stage is a stretch
   of time with its own place or mode: "the way there", "the stay".
2. **Step records.** One record per move, stay or checkpoint. Put the day and the hour first in the title; number
   the steps with `order` through the whole route; give every step but the last its `next`.
3. **What the steps depend on.** A record per deadline, task and payment; in each step list the ones it cannot
   happen without. One record may serve several steps: a return ticket is one payment for two moves.
4. **The lens.** An HTML file in the base root; the settings are YAML in the first HTML comment. Start with the
   header below.
5. **Build.** `node apps/standard/packages/lenses/kit/bin/shtukbase-lenses.js build --root <base>`; in a project with
   the package installed it is `shtuk run lenses build`.
6. **A look.** Open `<base>/route.html` in a browser. Go through the three views with the "Cards" switch; in the
   "Links" section switch on the hidden kinds of links one at a time.
7. **Checks.** `shtukbase-lenses.js check --root <base>` or `shtuk run --dir <base> lenses check` (the data is
   fresh). Then count: exactly one step has no `next`, and every step is on the canvas (the "Cards" counter equals the
   steps plus the linked records).

## A minimal header

Three stages and three supporting areas. Copy it and replace the collections, the stages and the fields with your own.

```html
<!--
---
type: Lens
title: Route map
icon: "🧭"
description: "One phrase: which road is on the map"
template: canvas
lensType: map
render: live
sources: [steps.md, "steps/*.md", deadlines.md, "deadlines/*.md", tasks.md, "tasks/*.md", payments.md, "payments/*.md"]
generator: "node apps/standard/packages/lenses/kit/bin/shtukbase-lenses.js build --root <base>"
look: atlas
surface: paper
areaMax: 1600
fit: width
show: all
mode: short
modes:
  - {id: names, label: "Names", card: {sub: false, size: xs, chips: []}}
  - {id: short, label: "Short", card: {sub: description, size: s}}
  - id: full
    label: "Detailed"
    card: {sub: statement, size: m}
    units: {before: 3, there: 3, back: 3, dates: 3, todo: 3, pay: 3}
layout:
  columns: "max-content max-content max-content"
  areas:
    - "before there back"
    - "dates todo pay"
regions:
  - {id: before, title: "Before", hint: "1–2 June", icon: "🏡", color: orange, units: 2,
     from: /steps, where: {stage: before}, sort: order, card: {sub: description, full: true, size: s, chips: [kind, status]}}
  - {id: there, title: "There", hint: "3–9 June", icon: "🏔️", color: green, units: 2,
     from: /steps, where: {stage: there}, sort: order, card: {sub: description, full: true, size: s, chips: [kind, status]}}
  - {id: back, title: "The way back", hint: "10 June", icon: "🌙", color: purple, units: 2,
     from: /steps, where: {stage: back}, sort: order, card: {sub: description, full: true, size: s, chips: [kind, status]}}
  - {id: dates, title: "Deadlines", hint: "the dates the steps rest on", icon: "⏳", color: red, units: 2,
     from: /deadlines, linked: true, sort: order, card: {sub: description, full: true, size: s, chips: [kind]}}
  - {id: todo, title: "Do beforehand", hint: "tasks a step cannot happen without", icon: "✅", color: yellow, units: 2,
     from: /tasks, linked: true, sort: order, card: {sub: description, full: true, size: s, chips: [status]}}
  - {id: pay, title: "To pay", hint: "tickets, beds and fees", icon: "🧾", color: blue, units: 2,
     from: /payments, linked: true, sort: order, card: {sub: description, full: true, size: s, chips: [status]}}
edges:
  - {field: next, from: [before, there, back], to: [before, there, back], label: "next", color: blue}
  - {field: deadline, from: [before, there, back], to: dates, label: "deadline", color: orange, dash: true}
  - {field: task, from: [before, there, back], to: todo, label: "do beforehand", color: purple, dash: true, off: true}
  - {field: payment, from: [before, there, back], to: pay, label: "to pay", color: green, off: true}
---
A paragraph for the reader: how to read the map. It is shown by the "About the lens" section of the side panel.
-->
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Route map</title>
<link rel="stylesheet" href="lib/kit.css">
<script src="lib/data.js"></script>
<script src="lib/kit.js"></script>
</head>
<body><p class="lx-missing">There is no data yet: build it with the command <code>shtukbase-lenses build</code> in the base root.</p></body>
</html>
```

A lens does not get its own `<style>`: everything a route map needs is in the options. In a project with the package
installed the `generator` line is `"shtuk run lenses build"`.

## What makes the map work

| Move | In the header | Why |
|---|---|---|
| Stages stand in one row, left to right | `layout.columns` with one `max-content` per stage, the first row of `layout.areas`; one area per stage with `where: {stage: …}` | the row is the time axis |
| Steps stack top to bottom inside a stage | `units: 2` on the area and `size: s` on its cards (an `s` card takes two cells), `sort: order` | a column reads as a list; the path goes down it without crossing cards |
| One path through the whole map | the edge `{field: next, from: [all stages], to: [all stages]}` and `show: all` | the arrow leads from a step to the following one, inside a stage and from the last step of a stage to the first of the next |
| Only what the steps point to stands below | the second row of `layout.areas`; areas with `linked: true`, listed after the stages | a deadline or a payment that no step needs does not load the picture |
| The path is always visible, the rest is asked for | `dash: true` on the deadlines; `off: true` on the frequent kinds (tasks, payments) | two kinds of arrows read at a glance; four make a cobweb |
| Three depths of reading | `modes`: `names`, `short`, `full` | names give the timeline, short gives the plan, detailed gives the text without opening records |
| What waits for an answer is marked | a `status` option such as "To confirm" (yellow) and `chips: [kind, status]` | the steps that may still move are found by color |

Notes on the options:

- `show: all` matters. With `look: atlas` a canvas opens in the "Regions" mode: one summary arrow between areas, and
  the arrows of cards only under the cursor. A route is read along its arrows, so they are shown at once.
- `linked: true` takes a record when it is linked, in either direction, with a record already placed on the canvas.
  Areas are filled in the order of `regions`, so the supporting areas go after all the stages.
- A wide supporting area spans several columns of the first row: in the example `"dates todo todo pay pay"` with
  `units: 4` for "Do beforehand" and "To pay" (two cards in a row).
- The "Detailed" view has one card size (`m`, three cells) and its own area widths (`units`): three cells for a
  column, six for an area of two cards in a row.
- `areaMax: 1600` lets an area that spans two columns be wider than 720 pixels in the "Detailed" view.

## How to read the result

- **The top row is time.** Stages go left to right, steps inside a stage top to bottom. The number in an area's
  header is how many steps the stage has.
- **The blue arrow is the path.** It leaves a step and enters the following one; from the last step of a stage it
  crosses to the top of the next stage. A place where the arrow stops before the last step is a hole in the route.
- **Chips say what a step is and how firm it is.** The yellow "To confirm" marks the steps that depend on
  somebody's answer; the task that asks for the answer stands below with its own state.
- **A dashed orange arrow leads to a deadline.** Several arrows into one deadline mean several steps rest on one date.
- **The other kinds of links are switched on in the legend** (the "Links" section of the side panel): a click on
  "do beforehand" or "to pay" shows the arrows of that kind, the number beside is how many there are. The "On hover"
  mode of the same section leaves only the arrows of the card under the cursor.
- **The "Cards" switch changes the depth.** "Names" leaves titles only, and since a title starts with the day and
  the hour, the canvas becomes a timeline read at a glance.
- **A click on a card opens the record:** the stage, the kind and the state under the title; the other fields (the
  time in words, the linked deadlines, tasks and payments) behind the chevron; then the text.
- **What is absent is not needed by any step.** A task or a payment that nothing points to is not on the map; look
  for it in its collection.

## What it looks like in the example

`examples/route/route.html` is a trip of fourteen steps in five stages: "Mosswick: before leaving" (2), "The way
there" (5), "Highmere" (4), "The way back" (2), "Mosswick: after" (1). Below stand six deadlines, seven tasks of
eight and seven payments of eight: `tasks/photo-prints.md` and `payments/rucksack.md` belong to no step and stay off
the canvas. Two steps carry "To confirm" (the course check-in and the course itself); both point to the task "Ask
the observatory about the hours", whose state is "Waiting for an answer". A return ticket is one payment for two
moves: "Ferry, both ways" and "Train, return ticket" each take arrows from two steps.

## A variation: what blocks what

The same recipe draws a map of open questions that hold each other. There is no single path there: instead of `next`
a question has a multiple relation "do this first" (`after`) to the same collection, and the edge is drawn with
`reverse: true`, so the arrow runs from the question to close first to the one that waits for it. The questions stand
in the middle in a frame, grouped by a `select` field (`area`); the deadlines are on the left; people and wallets
(through whom it is solved, what it is paid from) are on the right.

```yaml
layout:
  columns: "248px max-content 248px"
  areas:
    - "deadlines questions wallets"
    - "deadlines questions people"
regions:
  - {id: deadlines, title: "Deadlines", icon: "⏳", color: red, units: 2,
     from: /deadlines, sort: order, card: {sub: description, full: true, size: s, chips: [kind]}}
  - id: questions
    title: "Open questions"
    hint: "a red arrow: first close the question it starts from"
    icon: "🪢"
    color: gray
    layout: {columns: "max-content max-content"}
    regions:
      - {id: money, title: "Money", icon: "💰", color: green, units: 4,
         from: /questions, where: {area: money}, sort: order, card: {sub: description, full: true, size: s, chips: [urgency, status]}}
      - {id: papers, title: "Papers", icon: "🗂️", color: purple, units: 4,
         from: /questions, where: {area: papers}, sort: order, card: {sub: description, full: true, size: s, chips: [urgency, status]}}
  - {id: wallets, title: "Wallets", icon: "👛", color: green, units: 2,
     from: /wallets, sort: order, card: {sub: description, full: true, size: s, chips: []}}
  - {id: people, title: "People", icon: "🤝", color: purple, units: 2,
     from: /people, sort: order, card: {sub: description, full: true, size: s, chips: []}}
edges:
  - {field: after, from: [money, papers], to: [money, papers], label: "do this first", color: red, reverse: true}
  - {field: deadline, from: [money, papers], to: deadlines, label: "deadline", color: orange, dash: true}
  - {field: wallet, from: [money, papers], to: wallets, label: "paid from", color: green, off: true}
  - {field: who, from: [money, papers], to: people, label: "through whom", color: purple, dash: true, off: true}
```

The rest of the header (`look`, `surface`, `fit`, `show`, `modes`) is the same as for a route. The question that
most red arrows leave is where to start. `units: 4` puts two cards in a row inside each group; a group that is not
urgent can go into a second row of the frame (`layout.areas` of the frame).

## Common mistakes

- **A step without `next` breaks the path.** The chain of arrows stops there, and the following stage looks detached.
  Only the last step has no `next`.
- **A step whose `stage` no area takes is not on the map**, and neither are the arrows to it and from it. A record
  lands in the first matching area in the order of `regions`.
- **A supporting area listed before the stages stays empty**: `linked: true` looks only at what is already placed.
- **Too many kinds of links that are always on turn the canvas into a cobweb.** Leave on the path and one more kind
  at most (the deadlines); give the others `off: true`.
- **The time is only in `when`, not in the title.** In the "Names" view a card shows nothing but its title, and the
  map stops being a timeline. Keep `order` in step with the time too: an area sorts by `order`, not by the title.
- **A long `hint` on a stage.** A `max-content` column grows as wide as the longest line in it, and the cards then
  sit in the middle of a wide area. A hint is a few words (the dates); the explanation goes into the lens's text.
- **`size: auto` in the "Detailed" view.** Cards of three widths do not fit an area of `units: 2`, and the canvas
  stretches to several screens. Give the view one size and its own `units`, as in the header above.
- **A supporting record without `statement`.** The "Detailed" view reads `statement` on every card of the canvas; a
  deadline or a task that has only `description` shows a bare title there.
- **A state named `proposed`, `candidate`, `built`, `exists` or `taken`.** The atlas look draws such cards in its
  own way (a dashed outline, a green dot in the corner). Name the states of a step differently unless you mean exactly that.
- **No `show: all`.** The map opens with summary arrows between areas and the path is not visible.
- After editing records or the lens, `build` again: the lens reads `lib/data.js`, not markdown.
