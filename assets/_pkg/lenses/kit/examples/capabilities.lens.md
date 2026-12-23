---
type: Lens
title: Capabilities by direction
icon: "🧭"
description: "What the product can do in each direction of work and how many scenarios, intents and requirements it rests on"
template: board
from: /product/capabilities
sort: order
by: area
columns: {from: /product/areas, sort: order}
card: {sub: why, chips: [status]}
meters:
  - {label: scenarios, field: scenarios}
  - {label: intents, field: intents}
  - {label: requirements, field: realizes}
---

The columns are [directions](/product/areas.md), the cards are [capabilities](/product/capabilities.md) (the field `area`).
The counters at the bottom are how many links are in the fields `scenarios`, `intents` and `realizes`.
