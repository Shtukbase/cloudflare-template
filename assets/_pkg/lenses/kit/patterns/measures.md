# A map of measures

A map of measures shows every hypothesis, change and experiment of a system on one canvas: what is done, what worked,
what is being measured, what is only an idea, and where the remaining reserve is. The template is `measures`
(`kit/templates/measures.js`, its styles in `kit/kit.css`, the part "template measures"). The working base is
`shtuks/projects/measures/` in the repository: one collection of measures and two maps over it (Turbine and Shtukharness).

## One source of truth: a collection of measure pages

Each measure is one markdown page of a collection; the collection page declares the fields. The text of the page is
what the measure is and why; its first line is shown on the card.

```yaml
---
type: Measure
title: "Workflow-first: the agent writes a workflow, repeats run without the model"
turbineArea: "harness-solve"   # the area on one map
harnessArea: "plan"            # the area on another map; a page without the field is not on that map
status: "win"                  # an option of the collection's status field: its label, short label and colour
potential: 3                   # the remaining reserve toward the goal, 0-5; the card's "promise" is potential x 2
imp: 6                         # importance 1-10
diff: 5                        # difficulty 1-10 (10 = months)
qual: 3                        # effects on the map's nominations, -5..+5: measured once the status is a measured one,
econ: 4                        #   an expectation before
effect: "11 tasks x 3 seeds: 63/66 at 9 471 tokens per task against 64/66 at 23 611"
estimate: ""
flag: "bench/workflow-first.ts --arm wf-v5"
runs: ["shtuks/projects/csip/gpu/runs/vast-2026-12-11-run11.md"]
sources: ["shtuks/projects/shtukharness/research/automationbench-2026-12-11/index.md"]
---
The agent first writes a checked workflow; repeated requests then run it without model calls.
```

The status options carry `short` next to `label` and `color` (palette names: green, teal, blue, purple, yellow, gray,
orange, red…): the card tag shows the short label, the filters and the legend the long one.

## The lens

```yaml
<!--
---
type: Lens
title: "Turbine: every measure"
template: measures
lensType: map
render: live
from: "/measures"
recordType: "Measure"
area: "turbineArea"
effects: ["speed", "cap", "lat", "qual", "econ"]
nominations:
  imp: {"label": "Важность", "short": "Важн.", "hint": "…"}
  prom: {"label": "Перспектива", "short": "Персп.", "hint": "…"}
  diff: {"label": "Сложность", "short": "Сложн.", "hint": "…", "invert": true}
  speed: {"label": "Скорость", "short": "Скор.", "hint": "t/s"}
icons: {"kept": "check", "win": "trend", "running": "pulse", "built": "box", "building": "hammer", "idea": "bulb", "broken": "wrench", "rejected": "x"}
facts:
  - {"k": "Lag p95", "v": "78 s", "note": "goal 0", "tone": "bad"}
bottleneck: "One paragraph over the reserve list."
tiers:
  - {"id": 1, "n": "01", "title": "People and agents", "sub": "load, harness, gateway"}
areas:
  - {"id": "harness-solve", "tier": 1, "title": "Harness: finish tasks", "levels": "01", "color": "teal", "icon": "/assets/icons/harness.svg", "w": 760}
  - {"id": "registry", "tier": 5, "title": "Harness register", "color": "teal", "icon": "/assets/icons/list-checks.svg", "w": 560, "registry": {"from": "/@harness/measures", "aim": "aim"}}
links:
  - {"a": "harness-solve", "b": "model-weights", "label": "model behaviour"}
---
How to read the map.
-->
```

- `area` names the record field that places a measure on this map, so several maps share one collection.
- An area: `w` its width in pixels, `dx`/`dy` the offsets inside its band, `color` a palette name, `icon` an emoji or a
  sticker path from the base root (stickers of `shtukbase-icons`, copied into `/assets/icons/`), `hot` and `focus` a ring
  with a flag. `registry: {from, aim}` draws the pages of another folder as dots grouped by a field (a mounted register).
- `effects` are this map's nominations, in order; `nominations` give their labels, short labels and hints. `diff`
  carries `invert: true`: a high difficulty is red.

## What the map draws

- A card per measure, filled with the colour of the chosen fill: the status (default), the net effect, importance,
  promise or difficulty. On the card: the status tag, the title, the first line of the text, three score tiles with ten
  cells, and a −5…+5 bar for each non-zero effect. **One colour per scale, by its level**: red bad, yellow middle,
  green good; the effect bar is green for plus and red for minus; hatched while it is an expectation.
- Settled measures (`settled`, by default kept and rejected) are compact cards under the open ones.
- The side panel: "Now" (the facts), "Filters" (status chips, outcome, tier, the count), "Card fill" (the switch and
  its legend), "Where the reserve is" (areas by the sum of open potential; a click focuses the area).
- Far zoom (under 62 %) relayouts the map for the overview: tags, titles and score numbers only, larger.
- A click on a card opens the record in the kit's reader; on the live server its fields are edited there.

## Build and export

```sh
node apps/standard/packages/lenses/kit/bin/shtukbase-lenses.js build --root shtuks/projects/measures
node apps/standard/packages/lenses/kit/bin/shtukbase-lenses.js export turbine.html -o turbine-map.html --root shtuks/projects/measures
```

`build` writes `lib/` (the data and the kit); `export` writes one file with the data inside, for sending or publishing.
